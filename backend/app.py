import asyncio
import os
import time
import gradio as gr
from fastapi.staticfiles import StaticFiles

from db import DATABASE_URL, init_db
from routes import router
from tts import router as tts_router
from auth_routes import router as auth_router
from app_routes import router as app_router

try:
    import spaces
except ImportError:
    class _SpacesFallback:
        @staticmethod
        def GPU(fn=None, **_kwargs):
            return fn if fn is not None else (lambda f: f)

    spaces = _SpacesFallback()


@spaces.GPU
def gpu_status():
    """ZeroGPU-decorated function required by Hugging Face ZeroGPU Spaces."""
    return "UMEED ZeroGPU worker ready"


with gr.Blocks(title="UMEED Backend API") as demo:
    gr.Markdown(
        "# UMEED Backend API\n"
        "FastAPI + FaceFusion + Neon PostgreSQL backend is running.\n\n"
        "- Health check: `/health`\n"
        "- Swagger UI: `/docs`"
    )
    status_btn = gr.Button("Check GPU Status")
    status_out = gr.Textbox(label="Status")
    status_btn.click(fn=gpu_status, outputs=status_out)


def _attach_umeed_api(fastapi_app):
    existing_routes = list(fastapi_app.router.routes)

    @fastapi_app.get("/health", tags=["health"])
    async def health_check():
        return {
            "status": "ok",
            "database_configured": bool(DATABASE_URL),
            "redis_connected": False,
            "queue_mode": "in-process",
        }

    base_dir = os.path.dirname(os.path.abspath(__file__))
    for folder_name in ("outputs", "uploads", "data"):
        folder_path = os.path.join(base_dir, folder_name)
        os.makedirs(folder_path, exist_ok=True)
        fastapi_app.mount(f"/{folder_name}", StaticFiles(directory=folder_path), name=folder_name)

    fastapi_app.include_router(router)
    fastapi_app.include_router(tts_router)
    fastapi_app.include_router(auth_router)
    fastapi_app.include_router(app_router)

    # Prepend UMEED API & static routes before Gradio's catch-all SPA route
    new_routes = fastapi_app.router.routes[len(existing_routes):]
    fastapi_app.router.routes[:] = list(new_routes) + existing_routes


if __name__ == "__main__":
    if DATABASE_URL:
        try:
            asyncio.run(init_db())
        except Exception as exc:
            print(f"[HF Space] Warning: DB init skipped ({exc})")

    demo.launch(ssr_mode=False, prevent_thread_lock=True)
    if getattr(demo, "app", None) is not None:
        _attach_umeed_api(demo.app)
    while True:
        time.sleep(60)
