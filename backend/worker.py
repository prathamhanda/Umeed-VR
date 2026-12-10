from arq.connections import RedisSettings
from db import async_session, init_db, REDIS_HOST, REDIS_PORT, REDIS_PASSWORD, REDIS_SSL
from schemas import Job, VideoJob
from pipeline import swap_face_async
from video_pipeline import generate_video_async


async def startup(ctx):
    await init_db()

async def swap_face_task(ctx, job_id: str):
    print(f"[Worker] Starting face swap task for Job ID: {job_id}")
    
    async with async_session() as db:
        job = await db.get(Job, job_id)
        if not job:
            print(f"[Worker] Error: Job {job_id} not found in database.")
            return
        
        job.status = "processing"
        await db.commit()
        
        source = job.source_image
        target = job.target_video
        settings = job.settings or {}

    try:
        output_path = await swap_face_async(
            source_image=source,
            target_video=target,
            output_video=settings.get("output_video")
        )
        
        async with async_session() as db:
            db_job = await db.get(Job, job_id)
            if db_job:
                db_job.status = "completed"
                db_job.output_video = output_path
                await db.commit()
                print(f"[Worker] Success: Job {job_id} completed successfully. Output: {output_path}")

    except Exception as e:
        error_msg = str(e)
        print(f"[Worker] Failure: Job {job_id} failed. Error: {error_msg}")
        
        async with async_session() as db:
            db_job = await db.get(Job, job_id)
            if db_job:
                db_job.status = "failed"
                db_job.error_message = error_msg
                await db.commit()


async def generate_video_task(ctx, job_id: str):
    print(f"[Worker] Starting ByteDance V1 Lite video task for VideoJob ID: {job_id}")

    async with async_session() as db:
        job = await db.get(VideoJob, job_id)
        if not job:
            print(f"[Worker] Error: VideoJob {job_id} not found in database.")
            return

        job.status = "processing"
        await db.commit()

        model = job.model
        settings = dict(job.settings or {})
        settings.setdefault("prompt", job.prompt)

    async def _save_external_task_id(task_id: str):
        async with async_session() as db:
            db_job = await db.get(VideoJob, job_id)
            if db_job:
                db_job.external_task_id = task_id
                await db.commit()

    try:
        result = await generate_video_async(
            model=model,
            settings=settings,
            job_id=job_id,
            on_task_created=_save_external_task_id,
        )

        async with async_session() as db:
            db_job = await db.get(VideoJob, job_id)
            if db_job and db_job.status != "completed":
                db_job.status = "completed"
                db_job.external_task_id = result["task_id"]
                db_job.output_video = result["output_video"]
                db_job.remote_video_url = result["remote_video_url"]
                await db.commit()
                print(
                    f"[Worker] Success: VideoJob {job_id} completed successfully. "
                    f"Output: {result['output_video']}"
                )

    except Exception as e:
        error_msg = str(e)
        print(f"[Worker] Failure: VideoJob {job_id} failed. Error: {error_msg}")

        async with async_session() as db:
            db_job = await db.get(VideoJob, job_id)
            if db_job and db_job.status not in ["completed", "failed"]:
                db_job.status = "failed"
                db_job.error_message = error_msg
                await db.commit()


async def chain_story_task(ctx, job_id: str):
    """Stage 1 (Text-to-Video) -> Stage 2 (FaceFusion swap) chained task."""
    print(f"[Worker] Starting chained story task for Job ID: {job_id}")

    async with async_session() as db:
        job = await db.get(Job, job_id)
        if not job:
            print(f"[Worker] Error: Job {job_id} not found in database.")
            return
        job.status = "processing"
        await db.commit()
        source = job.source_image
        settings = dict(job.settings or {})

    try:
        video_res = await generate_video_async(
            model=settings.get("model") or "bytedance/v1-lite-text-to-video",
            settings={
                "prompt": settings.get("prompt", ""),
                "duration": settings.get("duration", 5),
                "resolution": settings.get("resolution", "720p"),
                "aspect_ratio": settings.get("aspect_ratio", "16:9"),
            },
            job_id=f"chain-{job_id}",
        )
        target_video = video_res["output_video"]
        output_path = await swap_face_async(
            source_image=source,
            target_video=target_video,
            output_video=settings.get("output_video"),
        )

        async with async_session() as db:
            db_job = await db.get(Job, job_id)
            if db_job:
                db_job.target_video = target_video
                db_job.status = "completed"
                db_job.output_video = output_path
                await db.commit()
                print(f"[Worker] Success: Chained Job {job_id} completed. Output: {output_path}")
    except Exception as e:
        error_msg = str(e)
        print(f"[Worker] Failure: Chained Job {job_id} failed. Error: {error_msg}")
        async with async_session() as db:
            db_job = await db.get(Job, job_id)
            if db_job:
                db_job.status = "failed"
                db_job.error_message = error_msg
                await db.commit()


class WorkerSettings:
    functions = [swap_face_task, generate_video_task, chain_story_task]
    on_startup = startup
    job_timeout = 1200
    redis_settings = RedisSettings(
        host=REDIS_HOST or "localhost",
        port=REDIS_PORT,
        password=REDIS_PASSWORD,
        ssl=REDIS_SSL.lower() in ("true", "1", "yes") if isinstance(REDIS_SSL, str) else bool(REDIS_SSL)
    )
