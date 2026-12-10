import os
import re
import uuid
import base64
import asyncio
from fastapi import APIRouter, HTTPException, Depends, Query, Request
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from auth import get_current_user
from db import get_db
from schemas import Job, User, VideoJob
from models import (
    SwapRequest,
    ChainJobRequest,
    VideoGenerateRequest,
    VideoJobSubmitResponse,
    VideoJobResponse,
    KieCallbackPayload,
    UploadImageRequest,
)
from video_pipeline import extract_result_url, download_video_async
from worker import swap_face_task, generate_video_task, chain_story_task

router = APIRouter()


def _schedule_in_process_task(request: Request, coro) -> None:
    tasks = getattr(request.app.state, "background_tasks", None)
    if tasks is None:
        tasks = set()
        request.app.state.background_tasks = tasks
    task = asyncio.create_task(coro)
    tasks.add(task)
    task.add_done_callback(tasks.discard)

_BASE_DIR = os.path.dirname(os.path.abspath(__file__))
_IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp"}
_VIDEO_EXTS = {".mp4", ".mov", ".webm"}
_MAX_UPLOAD_BYTES = 10 * 1024 * 1024  # 10 MB


def _serialize_swap_job(job: Job) -> dict:
    return {
        "job_id": job.id,
        "status": job.status,
        "source_image": job.source_image,
        "target_video": job.target_video,
        "output_video": f"/outputs/{os.path.basename(job.output_video)}" if job.output_video else None,
        "error_message": job.error_message,
        "created_at": job.created_at,
        "updated_at": job.updated_at,
    }


def _serialize_video_job(job: VideoJob) -> dict:
    return {
        "job_id": job.id,
        "model": job.model,
        "status": job.status,
        "prompt": job.prompt,
        "external_task_id": job.external_task_id,
        "output_video": f"/outputs/{os.path.basename(job.output_video)}" if job.output_video else None,
        "remote_video_url": job.remote_video_url,
        "error_message": job.error_message,
        "created_at": job.created_at,
        "updated_at": job.updated_at,
    }


@router.get("/assets")
async def list_assets():
    """List server-side seed photos, videos, uploaded photos, and generated outputs."""
    def _scan(subdir: str, allowed_exts: set[str]) -> list[str]:
        folder = os.path.join(_BASE_DIR, subdir)
        if not os.path.isdir(folder):
            return []
        items = []
        for name in sorted(os.listdir(folder)):
            if name.startswith("."):
                continue
            ext = os.path.splitext(name)[1].lower()
            if ext in allowed_exts and os.path.isfile(os.path.join(folder, name)):
                items.append(f"{subdir}/{name}")
        return items

    return {
        "images": _scan("data", _IMAGE_EXTS),
        "videos": _scan("data", _VIDEO_EXTS),
        "uploads": _scan("uploads", _IMAGE_EXTS),
        "outputs": _scan("outputs", _VIDEO_EXTS),
    }


@router.post("/uploads", status_code=201)
async def upload_photo(req: UploadImageRequest, user: User = Depends(get_current_user)):
    """Upload a child's photo as base64 JSON for face-swap story personalization."""
    ext = os.path.splitext(req.filename.strip())[1].lower()
    if ext not in _IMAGE_EXTS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported image format '{ext or 'unknown'}'. Use PNG, JPG, or WEBP.",
        )

    raw_b64 = req.data_base64.strip()
    if "," in raw_b64 and raw_b64.startswith("data:"):
        raw_b64 = raw_b64.split(",", 1)[1]

    try:
        content = base64.b64decode(raw_b64, validate=True)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid base64 image payload")

    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded image is empty")
    if len(content) > _MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Uploaded image exceeds 10 MB limit")

    stem = os.path.splitext(os.path.basename(req.filename.strip()))[0]
    safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "_", stem).strip("_")[:40] or "photo"
    filename = f"{uuid.uuid4().hex[:8]}_{safe_stem}{ext}"

    uploads_dir = os.path.join(_BASE_DIR, "uploads")
    os.makedirs(uploads_dir, exist_ok=True)
    abs_path = os.path.join(uploads_dir, filename)
    with open(abs_path, "wb") as f:
        f.write(content)

    return {
        "filename": filename,
        "path": f"uploads/{filename}",
        "url": f"/uploads/{filename}",
    }


@router.get("/jobs")
async def list_jobs(
    limit: int = Query(30, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(Job).where(Job.user_id == user.id).order_by(Job.created_at.desc()).limit(limit)
    )
    jobs = result.scalars().all()
    return [_serialize_swap_job(job) for job in jobs]


@router.post("/jobs", status_code=202)
async def create_job(
    req: SwapRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job_settings = {"output_video": req.output_video} if req.output_video else {}
    new_job = Job(
        user_id=user.id,
        source_image=req.source_image,
        target_video=req.target_video,
        settings=job_settings,
    )
    db.add(new_job)
    await db.commit()
    await db.refresh(new_job)

    redis_pool = getattr(request.app.state, "redis_pool", None)
    if redis_pool is not None:
        await redis_pool.enqueue_job("swap_face_task", new_job.id)
        print(f"[API] Job {new_job.id} enqueued on Redis.")
    else:
        _schedule_in_process_task(request, swap_face_task({}, new_job.id))
        print(f"[API] Job {new_job.id} scheduled in-process (Redis unavailable).")

    return {
        "job_id": new_job.id,
        "status": new_job.status,
        "created_at": new_job.created_at,
    }


@router.post("/jobs/chain", status_code=202)
async def create_chained_job(
    req: ChainJobRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    """Generate a Stage 1 template video and automatically personalize it with FaceFusion."""
    job_settings = {
        "prompt": req.prompt,
        "model": req.model or "bytedance/v1-lite-text-to-video",
        "duration": req.duration,
        "resolution": req.resolution,
        "aspect_ratio": req.aspect_ratio or "16:9",
        "output_video": req.output_video,
    }
    new_job = Job(
        user_id=user.id,
        source_image=req.source_image,
        target_video="pending-stage-1",
        settings=job_settings,
    )
    db.add(new_job)
    await db.commit()
    await db.refresh(new_job)

    redis_pool = getattr(request.app.state, "redis_pool", None)
    if redis_pool is not None:
        await redis_pool.enqueue_job("chain_story_task", new_job.id)
    else:
        _schedule_in_process_task(request, chain_story_task({}, new_job.id))

    return {
        "job_id": new_job.id,
        "status": new_job.status,
        "created_at": new_job.created_at,
    }


@router.get("/jobs/{job_id}")
async def get_job_status(
    job_id: str,
    request: Request,
    wait: bool = Query(False),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(Job, job_id)
    if not job or (job.user_id and job.user_id != user.id):
        raise HTTPException(status_code=404, detail="Job not found")

    if wait and job.status in ["pending", "processing"]:
        timeout_seconds = 30
        poll_interval = 1.0

        for _ in range(int(timeout_seconds / poll_interval)):
            if await request.is_disconnected():
                print(f"[API] Client disconnected early for Job: {job_id}")
                return

            db.expire_all()
            job = await db.get(Job, job_id)

            if job.status in ["completed", "failed"]:
                break

            await asyncio.sleep(poll_interval)

    return _serialize_swap_job(job)


@router.get("/videos", response_model=list[VideoJobResponse])
async def list_video_jobs(
    limit: int = Query(30, ge=1, le=100),
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(VideoJob).where(VideoJob.user_id == user.id).order_by(VideoJob.created_at.desc()).limit(limit)
    )
    jobs = result.scalars().all()
    return [_serialize_video_job(job) for job in jobs]


@router.post("/videos", status_code=202, response_model=VideoJobSubmitResponse)
async def create_video_job(
    req: VideoGenerateRequest,
    request: Request,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = req.model_dump(exclude_none=True)
    settings.pop("model", None)

    new_job = VideoJob(
        user_id=user.id,
        model=req.model,
        prompt=req.prompt,
        settings=settings,
    )
    db.add(new_job)
    await db.commit()
    await db.refresh(new_job)

    redis_pool = getattr(request.app.state, "redis_pool", None)
    if redis_pool is not None:
        await redis_pool.enqueue_job("generate_video_task", new_job.id)
        print(f"[API] VideoJob {new_job.id} ({new_job.model}) enqueued on Redis.")
    else:
        _schedule_in_process_task(request, generate_video_task({}, new_job.id))
        print(f"[API] VideoJob {new_job.id} ({new_job.model}) scheduled in-process (Redis unavailable).")

    return {
        "job_id": new_job.id,
        "model": new_job.model,
        "status": new_job.status,
        "created_at": new_job.created_at,
    }


@router.get("/videos/{job_id}", response_model=VideoJobResponse)
async def get_video_job_status(
    job_id: str,
    request: Request,
    wait: bool = Query(False),
    db: AsyncSession = Depends(get_db),
):
    job = await db.get(VideoJob, job_id)
    if not job:
        raise HTTPException(status_code=404, detail="Video job not found")

    if wait and job.status in ["pending", "processing"]:
        timeout_seconds = 30
        poll_interval = 1.0

        for _ in range(int(timeout_seconds / poll_interval)):
            if await request.is_disconnected():
                print(f"[API] Client disconnected early for VideoJob: {job_id}")
                break

            db.expire_all()
            job = await db.get(VideoJob, job_id)

            if job.status in ["completed", "failed"]:
                break

            await asyncio.sleep(poll_interval)

    return _serialize_video_job(job)


@router.post("/videos/callback")
async def video_generation_callback(
    payload: KieCallbackPayload,
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(
        select(VideoJob).where(VideoJob.external_task_id == payload.data.taskId)
    )
    job = result.scalar_one_or_none()
    if not job:
        print(f"[API] Received Kie.ai callback for unknown taskId: {payload.data.taskId}")
        return {"code": 200, "msg": "success"}

    if job.status in ["completed", "failed"]:
        return {"code": 200, "msg": "success"}

    if payload.data.state == "success":
        remote_url = extract_result_url(payload.data.model_dump())
        job.remote_video_url = remote_url
        if remote_url:
            try:
                job.output_video = await download_video_async(
                    remote_url,
                    output_video=(job.settings or {}).get("output_video"),
                    job_id=job.id,
                )
            except Exception as exc:
                print(f"[API] Warning: failed to download video in callback for VideoJob {job.id}: {exc}")
        job.status = "completed"
        print(f"[API] VideoJob {job.id} marked completed via callback (taskId={payload.data.taskId}).")
    else:
        fail_code = payload.data.failCode or "unknown"
        fail_msg = payload.data.failMsg or payload.msg or "Video generation failed"
        job.status = "failed"
        job.error_message = f"Video generation failed (code={fail_code}): {fail_msg}"
        print(f"[API] VideoJob {job.id} marked failed via callback (taskId={payload.data.taskId}): {job.error_message}")

    await db.commit()
    return {"code": 200, "msg": "success"}
