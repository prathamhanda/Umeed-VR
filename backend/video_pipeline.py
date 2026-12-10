import os
import sys
import json
import time
import asyncio
import argparse
from typing import Any, Awaitable, Callable, Dict, Optional

import httpx
from dotenv import load_dotenv

from models import BYTEDANCE_T2V_MODEL, BYTEDANCE_I2V_MODEL

load_dotenv()

KIE_API_BASE_URL = os.getenv("KIE_API_BASE_URL", "https://api.kie.ai").rstrip("/")
CREATE_TASK_PATH = "/api/v1/jobs/createTask"
RECORD_INFO_PATH = "/api/v1/jobs/recordInfo"


def _get_api_key(api_key: Optional[str] = None) -> str:
    key = api_key or os.getenv("KIE_API_KEY")
    if not key:
        raise RuntimeError("KIE_API_KEY environment variable is not set")
    return key


def _get_headers(api_key: Optional[str] = None) -> Dict[str, str]:
    return {
        "Authorization": f"Bearer {_get_api_key(api_key)}",
        "Content-Type": "application/json",
    }


GROK_T2V_MODEL = "grok-imagine/text-to-video"


def build_kie_payload(model: str, settings: Dict[str, Any]) -> Dict[str, Any]:
    """Build a Kie.ai createTask request payload for ByteDance V1 Lite (or Grok fallback) video models."""
    if model == GROK_T2V_MODEL:
        raw_ar = settings.get("aspect_ratio") or "16:9"
        allowed_grok_ar = {"16:9", "9:16", "1:1", "4:3", "3:4", "3:2", "2:3"}
        grok_ar = raw_ar if raw_ar in allowed_grok_ar else "16:9"
        raw_res = settings.get("resolution") or "480p"
        grok_res = "720p" if raw_res in ("720p", "1080p") else "480p"
        raw_dur = int(settings.get("duration", 5))
        grok_dur = "10" if raw_dur >= 10 else "6"
        input_data: Dict[str, Any] = {
            "prompt": settings["prompt"],
            "aspect_ratio": grok_ar,
            "mode": "normal",
            "duration": grok_dur,
            "resolution": grok_res,
        }
    else:
        input_data = {
            "prompt": settings["prompt"],
            "duration": str(settings.get("duration", 5)),
            "resolution": settings.get("resolution", "720p"),
            "camera_fixed": bool(settings.get("camera_fixed", False)),
        }

        if settings.get("enable_safety_checker") is not None:
            input_data["enable_safety_checker"] = bool(settings["enable_safety_checker"])

        seed = settings.get("seed")
        if seed is not None and int(seed) >= 0:
            input_data["seed"] = int(seed)

        if model == BYTEDANCE_T2V_MODEL:
            if settings.get("aspect_ratio") is not None:
                input_data["aspect_ratio"] = settings["aspect_ratio"]
        elif model == BYTEDANCE_I2V_MODEL:
            if not settings.get("image_url"):
                raise ValueError(f"image_url is required for {BYTEDANCE_I2V_MODEL}")
            input_data["image_url"] = settings["image_url"]
        else:
            raise ValueError(f"Unsupported video model: {model}")

    payload: Dict[str, Any] = {
        "model": model,
        "input": input_data,
    }

    callback_url = settings.get("callback_url") or os.getenv("KIE_CALLBACK_URL")
    if callback_url:
        payload["callBackUrl"] = callback_url

    return payload


def extract_result_url(task_data: Dict[str, Any]) -> Optional[str]:
    """Extract the first generated video URL from Kie.ai recordInfo / callback data."""
    result_json = task_data.get("resultJson")
    if isinstance(result_json, str) and result_json.strip():
        try:
            parsed = json.loads(result_json)
            urls = parsed.get("resultUrls") if isinstance(parsed, dict) else None
            if urls:
                return urls[0]
        except json.JSONDecodeError:
            pass
    elif isinstance(result_json, dict):
        urls = result_json.get("resultUrls")
        if urls:
            return urls[0]

    response_obj = task_data.get("response")
    if isinstance(response_obj, dict):
        urls = response_obj.get("resultUrls")
        if urls:
            return urls[0]

    return None


async def create_kie_task(
    payload: Dict[str, Any],
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    client: Optional[httpx.AsyncClient] = None,
) -> str:
    url = f"{(base_url or KIE_API_BASE_URL).rstrip('/')}{CREATE_TASK_PATH}"
    headers = _get_headers(api_key)

    async def _send(http_client: httpx.AsyncClient) -> Dict[str, Any]:
        resp = await http_client.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        return resp.json()

    if client is not None:
        body = await _send(client)
    else:
        async with httpx.AsyncClient(timeout=60.0) as http_client:
            body = await _send(http_client)

    code = body.get("code")
    if code != 200:
        raise RuntimeError(f"Kie.ai createTask failed (code={code}): {body.get('msg', 'Unknown error')}")

    task_id = (body.get("data") or {}).get("taskId")
    if not task_id:
        raise RuntimeError(f"Kie.ai createTask did not return taskId: {body}")

    return task_id


async def get_kie_task_details(
    task_id: str,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    client: Optional[httpx.AsyncClient] = None,
) -> Dict[str, Any]:
    url = f"{(base_url or KIE_API_BASE_URL).rstrip('/')}{RECORD_INFO_PATH}"
    headers = _get_headers(api_key)

    async def _send(http_client: httpx.AsyncClient) -> Dict[str, Any]:
        resp = await http_client.get(url, headers=headers, params={"taskId": task_id})
        resp.raise_for_status()
        return resp.json()

    if client is not None:
        body = await _send(client)
    else:
        async with httpx.AsyncClient(timeout=60.0) as http_client:
            body = await _send(http_client)

    code = body.get("code")
    if code != 200:
        raise RuntimeError(f"Kie.ai recordInfo failed (code={code}): {body.get('msg', 'Unknown error')}")

    data = body.get("data")
    if not isinstance(data, dict):
        raise RuntimeError(f"Kie.ai recordInfo returned empty data for taskId={task_id}")

    return data


async def download_video_async(
    video_url: str,
    output_video: Optional[str] = None,
    job_id: Optional[str] = None,
    client: Optional[httpx.AsyncClient] = None,
) -> str:
    root_dir = os.path.dirname(os.path.abspath(__file__))
    outputs_dir = os.path.join(root_dir, "outputs")
    os.makedirs(outputs_dir, exist_ok=True)

    if output_video:
        filename = os.path.basename(output_video)
    else:
        suffix = job_id or str(int(time.time()))
        filename = f"bytedance_{suffix}.mp4"

    abs_output = os.path.abspath(os.path.join(outputs_dir, filename))

    async def _stream_to_file(http_client: httpx.AsyncClient) -> None:
        async with http_client.stream("GET", video_url) as resp:
            resp.raise_for_status()
            with open(abs_output, "wb") as f:
                async for chunk in resp.aiter_bytes(chunk_size=65536):
                    f.write(chunk)

    if client is not None:
        await _stream_to_file(client)
    else:
        async with httpx.AsyncClient(follow_redirects=True, timeout=180.0) as http_client:
            await _stream_to_file(http_client)

    print(f"[VideoPipeline] Downloaded generated video to: {abs_output}")
    return abs_output


async def generate_video_async(
    model: str,
    settings: Dict[str, Any],
    job_id: str,
    on_task_created: Optional[Callable[[str], Awaitable[None]]] = None,
    poll_timeout: int = 900,
    initial_poll_interval: float = 3.0,
    max_poll_interval: float = 15.0,
    api_key: Optional[str] = None,
    base_url: Optional[str] = None,
    client: Optional[httpx.AsyncClient] = None,
) -> Dict[str, Any]:
    async def _run_model(http_client: httpx.AsyncClient, active_model: str) -> Dict[str, Any]:
        payload = build_kie_payload(active_model, settings)
        print(f"[VideoPipeline] Submitting task to Kie.ai ({active_model}) for Job {job_id}...")
        task_id = await create_kie_task(payload, api_key=api_key, base_url=base_url, client=http_client)
        print(f"[VideoPipeline] Kie.ai task created: {task_id} (Job {job_id}, model={active_model})")

        if on_task_created is not None:
            await on_task_created(task_id)

        deadline = time.monotonic() + poll_timeout
        interval = initial_poll_interval

        while True:
            task_data = await get_kie_task_details(
                task_id, api_key=api_key, base_url=base_url, client=http_client
            )
            state = task_data.get("state")

            if state == "success":
                remote_url = extract_result_url(task_data)
                if not remote_url:
                    raise RuntimeError(f"Kie.ai task {task_id} succeeded without resultUrls")

                output_path = await download_video_async(
                    remote_url,
                    output_video=settings.get("output_video"),
                    job_id=job_id,
                    client=http_client,
                )
                return {
                    "task_id": task_id,
                    "output_video": output_path,
                    "remote_video_url": remote_url,
                    "cost_time": task_data.get("costTime"),
                    "credits_consumed": task_data.get("creditsConsumed"),
                }

            if state == "fail":
                fail_code = str(task_data.get("failCode") or "unknown")
                fail_msg = task_data.get("failMsg") or "Video generation failed"
                raise RuntimeError(f"Video generation failed (code={fail_code}): {fail_msg}")

            if time.monotonic() >= deadline:
                raise TimeoutError(
                    f"Timed out waiting for Kie.ai task {task_id} after {poll_timeout}s (last state={state})"
                )

            await asyncio.sleep(interval)
            interval = min(interval * 1.5, max_poll_interval)

    async def _run(http_client: httpx.AsyncClient) -> Dict[str, Any]:
        try:
            return await _run_model(http_client, model)
        except RuntimeError as exc:
            if model == BYTEDANCE_T2V_MODEL and "code=500" in str(exc):
                print(
                    f"[VideoPipeline] {BYTEDANCE_T2V_MODEL} returned upstream 500 for Job {job_id}; "
                    f"retrying with {GROK_T2V_MODEL}..."
                )
                return await _run_model(http_client, GROK_T2V_MODEL)
            raise

    if client is not None:
        return await _run(client)

    async with httpx.AsyncClient(follow_redirects=True, timeout=180.0) as http_client:
        return await _run(http_client)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Kie.ai ByteDance V1 Lite Video Generation Pipeline")
    parser.add_argument("-p", "--prompt", required=True, help="Video generation prompt")
    parser.add_argument(
        "-m",
        "--model",
        default=BYTEDANCE_T2V_MODEL,
        choices=[BYTEDANCE_T2V_MODEL, BYTEDANCE_I2V_MODEL],
        help="ByteDance V1 Lite model variant",
    )
    parser.add_argument("--image-url", dest="image_url", help="Source image URL (for image-to-video)")
    parser.add_argument("-d", "--duration", type=int, default=5, choices=[5, 10], help="Duration in seconds (5 or 10)")
    parser.add_argument("-r", "--resolution", default="720p", choices=["480p", "720p", "1080p"], help="Output resolution")
    parser.add_argument("--aspect-ratio", dest="aspect_ratio", default="16:9", help="Output aspect ratio (text-to-video)")
    parser.add_argument("-o", "--output", dest="output_video", help="Optional output .mp4 filename")

    args = parser.parse_args()
    cli_settings = {
        "prompt": args.prompt,
        "duration": args.duration,
        "resolution": args.resolution,
        "aspect_ratio": args.aspect_ratio,
        "image_url": args.image_url,
        "output_video": args.output_video,
    }

    try:
        res = asyncio.run(generate_video_async(args.model, cli_settings, job_id="cli"))
        print(f"[Success] Video generated: {res['output_video']} (remote: {res['remote_video_url']})")
    except Exception as ex:
        print(f"Video pipeline error: {ex}", file=sys.stderr)
        sys.exit(1)
