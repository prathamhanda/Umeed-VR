from sqlalchemy import Column, String, DateTime, JSON
import uuid
from datetime import datetime, timezone
from db import Base

class Job(Base):
    __tablename__ = "jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    source_image = Column(String, nullable=False)
    target_video = Column(String, nullable=False)
    output_video = Column(String, nullable=True)
    status = Column(String, default="pending") 
    error_message = Column(String, nullable=True)
    settings = Column(JSON, nullable=True)      
    created_at = Column(DateTime, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class VideoJob(Base):
    __tablename__ = "video_jobs"

    id = Column(String, primary_key=True, default=lambda: str(uuid.uuid4()))
    model = Column(String, nullable=False)
    prompt = Column(String, nullable=False)
    external_task_id = Column(String, nullable=True, index=True)
    output_video = Column(String, nullable=True)
    remote_video_url = Column(String, nullable=True)
    status = Column(String, default="pending")
    error_message = Column(String, nullable=True)
    settings = Column(JSON, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))
