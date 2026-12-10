import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from arq import create_pool
from arq.connections import RedisSettings

from db import (
    DATABASE_URL,
    init_db,
    REDIS_HOST,
    REDIS_PORT,
    REDIS_PASSWORD,
    REDIS_SSL,
)
from routes import router
from tts import router as tts_router
from auth_routes import router as auth_router
from app_routes import router as app_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    app.state.redis_pool = None
    app.state.background_tasks = set()

    if DATABASE_URL:
        try:
            await init_db()
        except Exception as exc:
            print(f"[API] Warning: Database initialization skipped ({exc})")

    if REDIS_HOST:
        try:
            ssl_bool = (
                REDIS_SSL.lower() in ("true", "1", "yes")
                if isinstance(REDIS_SSL, str)
                else bool(REDIS_SSL)
            )
            app.state.redis_pool = await create_pool(
                RedisSettings(
                    host=REDIS_HOST,
                    port=REDIS_PORT,
                    password=REDIS_PASSWORD,
                    ssl=ssl_bool,
                    conn_timeout=3,
                    conn_retries=1,
                )
            )
        except Exception as exc:
            print(f"[API] Warning: Redis unavailable ({exc}); falling back to in-process background tasks.")

    yield

    for task in list(app.state.background_tasks):
        task.cancel()
    if app.state.redis_pool is not None:
        await app.state.redis_pool.close()


app = FastAPI(
    title="Umeed Backend API",
    description="FastAPI service for Umeed: AI and VR powered product for Special Needs Childern",
    version="1.0.0",
    lifespan=lifespan,
)

cors_origins_env = os.getenv("CORS_ORIGINS", "*").strip()
cors_origins = (
    ["*"]
    if not cors_origins_env or cors_origins_env == "*"
    else [o.strip() for o in cors_origins_env.split(",") if o.strip()]
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health", tags=["health"])
async def health_check():
    redis_connected = getattr(app.state, "redis_pool", None) is not None
    return {
        "status": "ok",
        "database_configured": bool(DATABASE_URL),
        "redis_connected": redis_connected,
        "queue_mode": "redis" if redis_connected else "in-process",
    }

base_dir = os.path.dirname(os.path.abspath(__file__))
outputs_dir = os.path.join(base_dir, "outputs")
os.makedirs(outputs_dir, exist_ok=True)
app.mount("/outputs", StaticFiles(directory=outputs_dir), name="outputs")

uploads_dir = os.path.join(base_dir, "uploads")
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")

data_dir = os.path.join(base_dir, "data")
os.makedirs(data_dir, exist_ok=True)
app.mount("/data", StaticFiles(directory=data_dir), name="data")

vr_classroom_dir = os.path.abspath(os.path.join(base_dir, "..", "vr-classroom"))
if os.path.isdir(vr_classroom_dir):
    app.mount("/vr-classroom", StaticFiles(directory=vr_classroom_dir, html=True), name="vr-classroom")

vr_barbershop_dir = os.path.abspath(os.path.join(base_dir, "..", "vr-barbershop"))
if os.path.isdir(vr_barbershop_dir):
    app.mount("/vr-barbershop", StaticFiles(directory=vr_barbershop_dir, html=True), name="vr-barbershop")

app.include_router(router)
app.include_router(tts_router)
app.include_router(auth_router)
app.include_router(app_router)
