import re
from datetime import datetime
from typing import Literal, Optional, Union
from pydantic import BaseModel, Field, field_validator, model_validator

BYTEDANCE_T2V_MODEL = "bytedance/v1-lite-text-to-video"
BYTEDANCE_I2V_MODEL = "bytedance/v1-lite-image-to-video"

VideoGenerationModel = Literal[
    "bytedance/v1-lite-text-to-video",
    "bytedance/v1-lite-image-to-video",
]
VideoResolution = Literal["480p", "720p", "1080p"]
VideoAspectRatio = Literal["16:9", "9:16", "1:1", "4:3", "3:4", "21:9"]

_HTTP_URL_RE = re.compile(r"^https?://")


def _validate_http_url(url: str, field_name: str) -> str:
    url = url.strip()
    if not _HTTP_URL_RE.match(url):
        raise ValueError(f"{field_name} must be an http:// or https:// URL")
    return url


def _validate_mp4_filename(v: Optional[str]) -> Optional[str]:
    if v is not None:
        v = v.strip()
        if not v:
            return None
        if not v.endswith(".mp4"):
            raise ValueError("output_video must end with the '.mp4' extension")
    return v


class SwapRequest(BaseModel):
    source_image: str
    target_video: str
    output_video: Optional[str] = None

    @field_validator("output_video")
    @classmethod
    def validate_output_video(cls, v: Optional[str]) -> Optional[str]:
        return _validate_mp4_filename(v)


class ChainJobRequest(BaseModel):
    source_image: str
    prompt: str = Field(..., min_length=1, max_length=10000)
    model: Optional[VideoGenerationModel] = None
    duration: Literal[5, 10] = 5
    resolution: VideoResolution = "720p"
    aspect_ratio: Optional[VideoAspectRatio] = "16:9"
    output_video: Optional[str] = None

    @field_validator("output_video")
    @classmethod
    def validate_output_video(cls, v: Optional[str]) -> Optional[str]:
        return _validate_mp4_filename(v)


class JobSubmitResponse(BaseModel):
    job_id: str
    status: str
    created_at: datetime


class JobResponse(BaseModel):
    job_id: str
    status: str
    output_video: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class VideoGenerateRequest(BaseModel):
    model: Optional[VideoGenerationModel] = None
    prompt: str = Field(..., min_length=1, max_length=10000)
    duration: Literal[5, 10] = 5
    resolution: VideoResolution = "720p"
    aspect_ratio: Optional[VideoAspectRatio] = "16:9"
    image_url: Optional[str] = None
    camera_fixed: bool = False
    seed: Optional[int] = Field(default=None, ge=0)
    enable_safety_checker: Optional[bool] = None

    # Optional callback & local output naming
    callback_url: Optional[str] = None
    output_video: Optional[str] = None

    @field_validator("duration", mode="before")
    @classmethod
    def coerce_duration(cls, v: Union[int, str]) -> int:
        if isinstance(v, str) and v.strip().isdigit():
            return int(v.strip())
        return v

    @field_validator("image_url")
    @classmethod
    def validate_image_url(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if not v:
                return None
            return _validate_http_url(v, "image_url")
        return v

    @field_validator("callback_url")
    @classmethod
    def validate_callback_url(cls, v: Optional[str]) -> Optional[str]:
        if v is not None:
            v = v.strip()
            if not v:
                return None
            return _validate_http_url(v, "callback_url")
        return v

    @field_validator("output_video")
    @classmethod
    def validate_output_video(cls, v: Optional[str]) -> Optional[str]:
        return _validate_mp4_filename(v)

    @model_validator(mode="after")
    def validate_model_payload(self) -> "VideoGenerateRequest":
        if self.model is None:
            self.model = BYTEDANCE_I2V_MODEL if self.image_url else BYTEDANCE_T2V_MODEL

        if self.model == BYTEDANCE_I2V_MODEL and not self.image_url:
            raise ValueError(f"image_url is required when model is '{BYTEDANCE_I2V_MODEL}'")

        if self.model == BYTEDANCE_T2V_MODEL and self.image_url is not None:
            raise ValueError(f"image_url is only supported by '{BYTEDANCE_I2V_MODEL}'")

        return self


class VideoJobSubmitResponse(BaseModel):
    job_id: str
    model: str
    status: str
    created_at: datetime


class VideoJobResponse(BaseModel):
    job_id: str
    model: str
    status: str
    prompt: Optional[str] = None
    external_task_id: Optional[str] = None
    output_video: Optional[str] = None
    remote_video_url: Optional[str] = None
    error_message: Optional[str] = None
    created_at: datetime
    updated_at: datetime


class UploadImageRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    data_base64: str = Field(..., min_length=1)


class KieCallbackData(BaseModel):
    taskId: str
    model: str
    state: Literal["success", "fail"]
    param: Optional[str] = None
    resultJson: Optional[str] = None
    failCode: Optional[str] = None
    failMsg: Optional[str] = None
    costTime: Optional[int] = None
    completeTime: Optional[int] = None
    createTime: Optional[int] = None
    updateTime: Optional[int] = None
    creditsConsumed: Optional[float] = None


class KieCallbackPayload(BaseModel):
    code: int
    msg: str
    data: KieCallbackData
