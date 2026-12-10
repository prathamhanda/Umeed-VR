import gradio as gr
import uvicorn
from main import app


@app.get("/", tags=["health"])
async def root_status():
    return {"service": "umeed-backend", "status": "ok", "docs": "/docs", "health": "/health"}


with gr.Blocks(title="UMEED Backend API") as demo:
    gr.Markdown(
        "# UMEED Backend API\n"
        "FastAPI + FaceFusion + Neon PostgreSQL backend is running.\n\n"
        "- Health check: `/health`\n"
        "- Swagger UI: `/docs`"
    )


gr.mount_gradio_app(app, demo, path="/gradio")

if __name__ == "__main__":
    uvicorn.run(app, host="0.0.0.0", port=7860)
