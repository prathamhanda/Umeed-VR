from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import get_current_user
from auth_routes import _serialize_child
from db import get_db
from schemas import AtecAssessment, CareMessage, ChildProfile, StoryRecord, User, VrSession

router = APIRouter(prefix="/api", tags=["domain"])


class ChildCreateRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    age: int = Field(default=6, ge=2, le=25)
    diagnosis: str = Field(default="ASD", max_length=120)
    preferredLanguage: str = Field(default="hinglish", max_length=40)
    sensoryPreferences: List[str] = Field(default_factory=list)
    avatarColor: str = Field(default="coral", max_length=32)


class ChildPatchRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=100)
    age: Optional[int] = Field(default=None, ge=2, le=25)
    diagnosis: Optional[str] = None
    preferredLanguage: Optional[str] = None
    sensoryPreferences: Optional[List[str]] = None
    avatarColor: Optional[str] = None


class StoryCreateRequest(BaseModel):
    id: Optional[str] = None
    childId: str
    title: str = Field(..., min_length=1, max_length=200)
    skillArea: str = "Social situations"
    scenario: str = "birthday"
    templateId: str = "custom"
    jobKind: str = "video"
    backendJobId: Optional[str] = None
    status: str = "pending"
    model: Optional[str] = None
    prompt: Optional[str] = None
    duration: int = 8
    aspectRatio: Optional[str] = None
    sourceImage: Optional[str] = None
    targetVideo: Optional[str] = None
    outputVideo: Optional[str] = None
    remoteVideoUrl: Optional[str] = None
    externalTaskId: Optional[str] = None
    errorMessage: Optional[str] = None
    accent: str = "coral"


class StoryPatchRequest(BaseModel):
    status: Optional[str] = None
    outputVideo: Optional[str] = None
    remoteVideoUrl: Optional[str] = None
    externalTaskId: Optional[str] = None
    errorMessage: Optional[str] = None
    reaction: Optional[str] = None
    notes: Optional[List[str]] = None
    favorite: Optional[bool] = None
    title: Optional[str] = None


class VrSessionCreateRequest(BaseModel):
    childId: str
    scenarioId: str
    title: str
    language: str = "hinglish"
    durationSec: int = Field(default=0, ge=0)
    comfortRating: int = Field(default=4, ge=1, le=5)
    notes: Optional[str] = None
    completed: bool = True


class AtecCreateRequest(BaseModel):
    childId: str
    speechScore: int = Field(..., ge=0, le=28)
    sociabilityScore: int = Field(..., ge=0, le=40)
    sensoryScore: int = Field(..., ge=0, le=36)
    healthScore: int = Field(..., ge=0, le=75)
    notes: Optional[str] = None


class MessageCreateRequest(BaseModel):
    childId: str
    body: str = Field(..., min_length=1, max_length=2000)


def _serialize_story(s: StoryRecord) -> dict:
    return {
        "id": s.id,
        "childId": s.child_id,
        "title": s.title,
        "skillArea": s.skill_area,
        "thumbnail": s.scenario,
        "templateId": s.template_id,
        "jobKind": s.job_kind,
        "backendJobId": s.backend_job_id,
        "status": s.status,
        "model": s.model,
        "prompt": s.prompt,
        "duration": s.duration,
        "aspectRatio": s.aspect_ratio,
        "sourceImage": s.source_image,
        "targetVideo": s.target_video,
        "outputVideo": s.output_video,
        "remoteVideoUrl": s.remote_video_url,
        "externalTaskId": s.external_task_id,
        "errorMessage": s.error_message,
        "reaction": s.reaction,
        "notes": s.notes or [],
        "favorite": s.favorite,
        "accent": s.accent,
        "createdAt": s.created_at.date().isoformat() if s.created_at else "",
        "isSample": False,
    }


def _serialize_vr(v: VrSession) -> dict:
    return {
        "id": v.id,
        "childId": v.child_id,
        "scenarioId": v.scenario_id,
        "title": v.title,
        "language": v.language,
        "durationSec": v.duration_sec,
        "comfortRating": v.comfort_rating,
        "notes": v.notes,
        "completed": v.completed,
        "createdAt": v.created_at.isoformat() if v.created_at else "",
    }


def _serialize_atec(a: AtecAssessment) -> dict:
    return {
        "id": a.id,
        "childId": a.child_id,
        "speechScore": a.speech_score,
        "sociabilityScore": a.sociability_score,
        "sensoryScore": a.sensory_score,
        "healthScore": a.health_score,
        "totalScore": a.total_score,
        "notes": a.notes,
        "createdAt": a.created_at.date().isoformat() if a.created_at else "",
    }


def _serialize_message(m: CareMessage) -> dict:
    return {
        "id": m.id,
        "childId": m.child_id,
        "senderName": m.sender_name,
        "senderRole": m.sender_role,
        "body": m.body,
        "createdAt": m.created_at.isoformat() if m.created_at else "",
    }


async def _verify_child_owner(db: AsyncSession, user: User, child_id: str) -> ChildProfile:
    child = await db.get(ChildProfile, child_id)
    if not child or child.user_id != user.id:
        raise HTTPException(status_code=404, detail="Child profile not found")
    return child


@router.get("/children")
async def list_children(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    res = await db.execute(
        select(ChildProfile).where(ChildProfile.user_id == user.id).order_by(ChildProfile.created_at.asc())
    )
    return [_serialize_child(c) for c in res.scalars().all()]


@router.post("/children", status_code=status.HTTP_201_CREATED)
async def create_child(
    req: ChildCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    child = ChildProfile(
        user_id=user.id,
        name=req.name.strip(),
        age=req.age,
        diagnosis=req.diagnosis.strip(),
        preferred_language=req.preferredLanguage.strip().lower(),
        sensory_preferences=req.sensoryPreferences,
        avatar_color=req.avatarColor,
    )
    db.add(child)
    await db.commit()
    await db.refresh(child)
    return _serialize_child(child)


@router.patch("/children/{child_id}")
async def patch_child(
    child_id: str,
    req: ChildPatchRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    child = await _verify_child_owner(db, user, child_id)
    if req.name is not None:
        child.name = req.name.strip()
    if req.age is not None:
        child.age = req.age
    if req.diagnosis is not None:
        child.diagnosis = req.diagnosis
    if req.preferredLanguage is not None:
        child.preferred_language = req.preferredLanguage
    if req.sensoryPreferences is not None:
        child.sensory_preferences = req.sensoryPreferences
    if req.avatarColor is not None:
        child.avatar_color = req.avatarColor
    await db.commit()
    await db.refresh(child)
    return _serialize_child(child)


@router.delete("/children/{child_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_child(
    child_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    child = await _verify_child_owner(db, user, child_id)
    await db.delete(child)
    await db.commit()


@router.get("/stories")
async def list_stories(
    childId: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(StoryRecord).where(StoryRecord.user_id == user.id)
    if childId:
        stmt = stmt.where(StoryRecord.child_id == childId)
    stmt = stmt.order_by(StoryRecord.created_at.desc())
    res = await db.execute(stmt)
    return [_serialize_story(s) for s in res.scalars().all()]


@router.post("/stories", status_code=status.HTTP_201_CREATED)
async def create_story(
    req: StoryCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _verify_child_owner(db, user, req.childId)
    story = StoryRecord(
        id=req.id,
        user_id=user.id,
        child_id=req.childId,
        title=req.title.strip(),
        skill_area=req.skillArea,
        scenario=req.scenario,
        template_id=req.templateId,
        job_kind=req.jobKind,
        backend_job_id=req.backendJobId,
        status=req.status,
        model=req.model,
        prompt=req.prompt,
        duration=req.duration,
        aspect_ratio=req.aspectRatio,
        source_image=req.sourceImage,
        target_video=req.targetVideo,
        output_video=req.outputVideo,
        remote_video_url=req.remoteVideoUrl,
        external_task_id=req.externalTaskId,
        error_message=req.errorMessage,
        accent=req.accent,
    )
    db.add(story)
    await db.commit()
    await db.refresh(story)
    return _serialize_story(story)


@router.patch("/stories/{story_id}")
async def patch_story(
    story_id: str,
    req: StoryPatchRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    story = await db.get(StoryRecord, story_id)
    if not story or story.user_id != user.id:
        raise HTTPException(status_code=404, detail="Story not found")
    for field, attr in [
        ("status", "status"),
        ("outputVideo", "output_video"),
        ("remoteVideoUrl", "remote_video_url"),
        ("externalTaskId", "external_task_id"),
        ("errorMessage", "error_message"),
        ("reaction", "reaction"),
        ("notes", "notes"),
        ("favorite", "favorite"),
        ("title", "title"),
    ]:
        val = getattr(req, field)
        if val is not None:
            setattr(story, attr, val)
    await db.commit()
    await db.refresh(story)
    return _serialize_story(story)


@router.delete("/stories/{story_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_story(
    story_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    story = await db.get(StoryRecord, story_id)
    if not story or story.user_id != user.id:
        raise HTTPException(status_code=404, detail="Story not found")
    await db.delete(story)
    await db.commit()


@router.get("/vr-sessions")
async def list_vr_sessions(
    childId: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(VrSession).where(VrSession.user_id == user.id)
    if childId:
        stmt = stmt.where(VrSession.child_id == childId)
    stmt = stmt.order_by(VrSession.created_at.desc())
    res = await db.execute(stmt)
    return [_serialize_vr(v) for v in res.scalars().all()]


@router.post("/vr-sessions", status_code=status.HTTP_201_CREATED)
async def create_vr_session(
    req: VrSessionCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _verify_child_owner(db, user, req.childId)
    session = VrSession(
        user_id=user.id,
        child_id=req.childId,
        scenario_id=req.scenarioId,
        title=req.title,
        language=req.language,
        duration_sec=req.durationSec,
        comfort_rating=req.comfortRating,
        notes=req.notes,
        completed=req.completed,
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)
    return _serialize_vr(session)


@router.get("/atec")
async def list_atec(
    childId: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(AtecAssessment).where(AtecAssessment.user_id == user.id)
    if childId:
        stmt = stmt.where(AtecAssessment.child_id == childId)
    stmt = stmt.order_by(AtecAssessment.created_at.desc())
    res = await db.execute(stmt)
    return [_serialize_atec(a) for a in res.scalars().all()]


@router.post("/atec", status_code=status.HTTP_201_CREATED)
async def create_atec(
    req: AtecCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _verify_child_owner(db, user, req.childId)
    total = req.speechScore + req.sociabilityScore + req.sensoryScore + req.healthScore
    entry = AtecAssessment(
        user_id=user.id,
        child_id=req.childId,
        speech_score=req.speechScore,
        sociability_score=req.sociabilityScore,
        sensory_score=req.sensoryScore,
        health_score=req.healthScore,
        total_score=total,
        notes=req.notes,
    )
    db.add(entry)
    await db.commit()
    await db.refresh(entry)
    return _serialize_atec(entry)


@router.get("/messages")
async def list_messages(
    childId: Optional[str] = Query(default=None),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    stmt = select(CareMessage).where(CareMessage.user_id == user.id)
    if childId:
        stmt = stmt.where(CareMessage.child_id == childId)
    stmt = stmt.order_by(CareMessage.created_at.asc())
    res = await db.execute(stmt)
    return [_serialize_message(m) for m in res.scalars().all()]


@router.post("/messages", status_code=status.HTTP_201_CREATED)
async def create_message(
    req: MessageCreateRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    await _verify_child_owner(db, user, req.childId)
    msg = CareMessage(
        user_id=user.id,
        child_id=req.childId,
        sender_name=user.name,
        sender_role=user.role,
        body=req.body.strip(),
    )
    db.add(msg)
    await db.commit()
    await db.refresh(msg)
    return _serialize_message(msg)
