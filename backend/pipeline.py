import os
import sys
import asyncio
import subprocess
import argparse


def _get_python_executable(root_dir: str) -> str:
    search_paths = [
        os.path.join(root_dir, "env", "bin", "python"),
        os.path.join(root_dir, "env", "Scripts", "python.exe"),
        os.path.join(root_dir, ".venv", "bin", "python"),
        os.path.join(root_dir, ".venv", "Scripts", "python.exe"),
        os.path.join(root_dir, "facefusion", "env", "bin", "python"),
        os.path.join(root_dir, "facefusion", "env", "Scripts", "python.exe"),
    ]

    for path in search_paths:
        if os.path.exists(path):
            return path

    return sys.executable


def _get_execution_providers() -> list[str]:
    env_val = os.getenv("FACEFUSION_EXECUTION_PROVIDERS", "").strip()
    if env_val:
        return [p.strip() for p in env_val.split(",") if p.strip()]
    return ["coreml"] if sys.platform == "darwin" else ["cpu"]


def _get_processors() -> list[str]:
    env_val = os.getenv("FACEFUSION_PROCESSORS", "").strip()
    if env_val:
        return [p.strip() for p in env_val.split(",") if p.strip()]
    providers = _get_execution_providers()
    if providers == ["cpu"]:
        # Optimized preset for CPU-only containers (e.g. Hugging Face Spaces 16 GB RAM)
        return ["face_swapper", "face_enhancer"]
    return ["face_swapper", "expression_restorer", "face_enhancer", "frame_enhancer"]


def _resolve_input_path(root_dir: str, path: str) -> str:
    abs_path = os.path.abspath(path)
    if os.path.exists(abs_path):
        return abs_path
    if not os.path.isabs(path):
        rel_path = os.path.abspath(os.path.join(root_dir, path))
        if os.path.exists(rel_path):
            return rel_path
    return abs_path


def swap_face(source_image: str, target_video: str, output_video: str = None) -> str:
    root_dir = os.path.dirname(os.path.abspath(__file__))

    abs_source = _resolve_input_path(root_dir, source_image)
    abs_target = _resolve_input_path(root_dir, target_video)

    if not os.path.exists(abs_source):
        raise FileNotFoundError(f"Source image not found: {abs_source}")
    if not os.path.exists(abs_target):
        raise FileNotFoundError(f"Target video not found: {abs_target}")

    if not output_video:
        target_name = os.path.basename(abs_target)
        output_video = os.path.join(root_dir, "outputs", f"swapped_{target_name}")

    abs_output = os.path.abspath(output_video)
    os.makedirs(os.path.dirname(abs_output), exist_ok=True)

    env_python = _get_python_executable(root_dir)

    cmd = [
        env_python,
        "facefusion.py",
        "headless-run",
        "-s", abs_source,
        "-t", abs_target,
        "-o", abs_output,
        "--processors", *_get_processors(),
        "--execution-providers", *_get_execution_providers()
    ]

    facefusion_dir = os.path.join(root_dir, "facefusion")

    print(f"Executing FaceFusion command:\n{' '.join(cmd)}")
    print(f"Working Directory: {facefusion_dir}\n")

    try:
        result = subprocess.run(cmd, cwd=facefusion_dir, check=True)
        if result.returncode == 0:
            print(f"\n[Success] Custom video generated successfully: {abs_output}")
            return abs_output
        else:
            raise RuntimeError(f"FaceFusion exited with non-zero exit code: {result.returncode}")
    except subprocess.CalledProcessError as e:
        print(f"\n[Error] FaceFusion command execution failed.", file=sys.stderr)
        raise e


async def swap_face_async(source_image: str, target_video: str, output_video: str = None) -> str:
    root_dir = os.path.dirname(os.path.abspath(__file__))

    abs_source = _resolve_input_path(root_dir, source_image)
    abs_target = _resolve_input_path(root_dir, target_video)

    if not os.path.exists(abs_source):
        raise FileNotFoundError(f"Source image not found: {abs_source}")
    if not os.path.exists(abs_target):
        raise FileNotFoundError(f"Target video not found: {abs_target}")

    if not output_video:
        target_name = os.path.basename(abs_target)
        output_video = os.path.join(root_dir, "outputs", f"swapped_{target_name}")

    abs_output = os.path.abspath(output_video)
    os.makedirs(os.path.dirname(abs_output), exist_ok=True)

    env_python = _get_python_executable(root_dir)

    cmd = [
        env_python,
        "facefusion.py",
        "headless-run",
        "-s", abs_source,
        "-t", abs_target,
        "-o", abs_output,
        "--processors", *_get_processors(),
        "--execution-providers", *_get_execution_providers()
    ]

    facefusion_dir = os.path.join(root_dir, "facefusion")

    print(f"Executing FaceFusion command asynchronously:\n{' '.join(cmd)}")
    print(f"Working Directory: {facefusion_dir}\n")

    process = await asyncio.create_subprocess_exec(
        *cmd,
        cwd=facefusion_dir,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE
    )

    stdout, stderr = await process.communicate()

    if process.returncode == 0:
        print(f"\n[Success] Custom video generated successfully: {abs_output}")
        return abs_output
    else:
        err_msg = stderr.decode() if stderr else f"Exited with code {process.returncode}"
        raise RuntimeError(f"FaceFusion exited with non-zero exit code: {process.returncode}. Details: {err_msg}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="FaceFusion Video Swapping Pipeline")
    parser.add_argument(
        "-s", "--source", required=True, help="Path to the source face image"
    )
    parser.add_argument(
        "-t", "--target", required=True, help="Path to the target seed video"
    )
    parser.add_argument(
        "-o", "--output", help="Optional path to output video"
    )

    args = parser.parse_args()

    try:
        swap_face(
            source_image=args.source,
            target_video=args.target,
            output_video=args.output
        )
    except Exception as ex:
        print(f"Pipeline error: {ex}", file=sys.stderr)
        sys.exit(1)
