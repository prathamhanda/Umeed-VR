from sqlalchemy import Column, String, Integer, Boolean, DateTime, JSON, ForeignKey
import uuid
from datetime import datetime, timezone
from db import Base


def _utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    name = Column(String, nullable=False)
    email = Column(String, nullable=False, unique=True, index=True)
    password_hash = Column(String, nullable=False)
    role = Column(String, default="parent", nullable=False)
    consent_accepted = Column(Boolean, default=False, nullable=False)
    accessibility = Column(
        JSON,
        default=lambda: {
            "fontSize": "default",
            "reducedMotion": False,
            "highContrast": False,
            "soundEnabled": True,
        },
    )
    created_at = Column(DateTime(timezone=True), default=_utcnow)


class ChildProfile(Base):
    __tablename__ = "child_profiles"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    name = Column(String, nullable=False)
    age = Column(Integer, default=6, nullable=False)
    diagnosis = Column(String, default="ASD", nullable=False)
    preferred_language = Column(String, default="hinglish", nullable=False)
    sensory_preferences = Column(JSON, default=list)
    avatar_color = Column(String, default="coral", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow)


class StoryRecord(Base):
    __tablename__ = "story_records"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    child_id = Column(String, ForeignKey("child_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    title = Column(String, nullable=False)
    skill_area = Column(String, default="Social situations", nullable=False)
    scenario = Column(String, default="birthday", nullable=False)
    template_id = Column(String, default="custom", nullable=False)
    job_kind = Column(String, default="video", nullable=False)  # video | swap | chain
    backend_job_id = Column(String, nullable=True, index=True)
    status = Column(String, default="pending", nullable=False)
    model = Column(String, nullable=True)
    prompt = Column(String, nullable=True)
    duration = Column(Integer, default=8, nullable=False)
    aspect_ratio = Column(String, nullable=True)
    source_image = Column(String, nullable=True)
    target_video = Column(String, nullable=True)
    output_video = Column(String, nullable=True)
    remote_video_url = Column(String, nullable=True)
    external_task_id = Column(String, nullable=True)
    error_message = Column(String, nullable=True)
    reaction = Column(String, nullable=True)
    notes = Column(JSON, default=list)
    favorite = Column(Boolean, default=False, nullable=False)
    accent = Column(String, default="coral", nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class VrSession(Base):
    __tablename__ = "vr_sessions"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    child_id = Column(String, ForeignKey("child_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    scenario_id = Column(String, nullable=False)
    title = Column(String, nullable=False)
    language = Column(String, default="hinglish", nullable=False)
    duration_sec = Column(Integer, default=0, nullable=False)
    comfort_rating = Column(Integer, default=4, nullable=False)
    notes = Column(String, nullable=True)
    completed = Column(Boolean, default=True, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow)


class AtecAssessment(Base):
    __tablename__ = "atec_assessments"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    child_id = Column(String, ForeignKey("child_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    speech_score = Column(Integer, default=0, nullable=False)
    sociability_score = Column(Integer, default=0, nullable=False)
    sensory_score = Column(Integer, default=0, nullable=False)
    health_score = Column(Integer, default=0, nullable=False)
    total_score = Column(Integer, default=0, nullable=False)
    notes = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow)


class CareMessage(Base):
    __tablename__ = "care_messages"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    child_id = Column(String, ForeignKey("child_profiles.id", ondelete="CASCADE"), nullable=False, index=True)
    sender_name = Column(String, nullable=False)
    sender_role = Column(String, default="parent", nullable=False)
    body = Column(String, nullable=False)
    created_at = Column(DateTime(timezone=True), default=_utcnow)


class Job(Base):
    __tablename__ = "jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, nullable=True, index=True)
    child_id = Column(String, nullable=True, index=True)
    source_image = Column(String, nullable=False)
    target_video = Column(String, nullable=False)
    output_video = Column(String, nullable=True)
    status = Column(String, default="pending")
    error_message = Column(String, nullable=True)
    settings = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)


class VideoJob(Base):
    __tablename__ = "video_jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id = Column(String, nullable=True, index=True)
    child_id = Column(String, nullable=True, index=True)
    model = Column(String, nullable=False)
    prompt = Column(String, nullable=False)
    external_task_id = Column(String, nullable=True, index=True)
    output_video = Column(String, nullable=True)
    remote_video_url = Column(String, nullable=True)
    status = Column(String, default="pending")
    error_message = Column(String, nullable=True)
    settings = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=_utcnow)
    updated_at = Column(DateTime(timezone=True), default=_utcnow, onupdate=_utcnow)
