from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from auth import create_access_token, get_current_user, hash_password, verify_password
from db import get_db
from schemas import ChildProfile, User

router = APIRouter(prefix="/api/auth", tags=["auth"])


class RegisterRequest(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=6, max_length=128)
    role: Literal["parent", "therapist", "educator"] = "parent"


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=255)
    password: str = Field(..., min_length=1, max_length=128)


class ConsentPatchRequest(BaseModel):
    consent_accepted: bool = True


class AccessibilityPatchRequest(BaseModel):
    fontSize: Optional[Literal["default", "large", "xl"]] = None
    reducedMotion: Optional[bool] = None
    highContrast: Optional[bool] = None
    soundEnabled: Optional[bool] = None


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email,
        "role": user.role,
        "consent_accepted": user.consent_accepted,
        "accessibility": user.accessibility or {
            "fontSize": "default",
            "reducedMotion": False,
            "highContrast": False,
            "soundEnabled": True,
        },
        "created_at": user.created_at,
    }


def _serialize_child(child: ChildProfile) -> dict:
    return {
        "id": child.id,
        "name": child.name,
        "age": child.age,
        "diagnosis": child.diagnosis,
        "preferredLanguage": child.preferred_language,
        "sensoryPreferences": child.sensory_preferences or [],
        "avatarColor": child.avatar_color,
        "created_at": child.created_at,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    normalized_email = req.email.strip().lower()
    existing = await db.execute(select(User).where(User.email == normalized_email))
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        )

    user = User(
        name=req.name.strip(),
        email=normalized_email,
        password_hash=hash_password(req.password),
        role=req.role,
        consent_accepted=False,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token(user.id, user.email, user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user),
        "children": [],
    }


@router.post("/login")
async def login(req: LoginRequest, db: AsyncSession = Depends(get_db)):
    normalized_email = req.email.strip().lower()
    result = await db.execute(select(User).where(User.email == normalized_email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(req.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password",
        )

    children_res = await db.execute(
        select(ChildProfile).where(ChildProfile.user_id == user.id).order_by(ChildProfile.created_at.asc())
    )
    children = children_res.scalars().all()
    token = create_access_token(user.id, user.email, user.role)
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user),
        "children": [_serialize_child(c) for c in children],
    }


@router.get("/me")
async def me(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    children_res = await db.execute(
        select(ChildProfile).where(ChildProfile.user_id == user.id).order_by(ChildProfile.created_at.asc())
    )
    children = children_res.scalars().all()
    return {
        "user": _serialize_user(user),
        "children": [_serialize_child(c) for c in children],
    }


@router.patch("/consent")
async def update_consent(
    req: ConsentPatchRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    user.consent_accepted = req.consent_accepted
    await db.commit()
    await db.refresh(user)
    return {"user": _serialize_user(user)}


@router.patch("/accessibility")
async def update_accessibility(
    req: AccessibilityPatchRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    current = dict(user.accessibility or {})
    patch = req.model_dump(exclude_none=True)
    current.update(patch)
    user.accessibility = current
    await db.commit()
    await db.refresh(user)
    return {"user": _serialize_user(user)}
