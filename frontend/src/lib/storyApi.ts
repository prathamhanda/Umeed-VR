const RAW_ENV_BACKEND_URL = ((import.meta.env.VITE_BACKEND_URL as string | undefined) ?? "")
  .trim()
  .replace(/\/+$/, "");

export const DEFAULT_BACKEND_URL =
  RAW_ENV_BACKEND_URL || (import.meta.env.DEV ? "http://127.0.0.1:8000" : "");

export const BYTEDANCE_T2V_MODEL = "bytedance/v1-lite-text-to-video" as const;
export const BYTEDANCE_I2V_MODEL = "bytedance/v1-lite-image-to-video" as const;

export type VideoModel = typeof BYTEDANCE_T2V_MODEL | typeof BYTEDANCE_I2V_MODEL;
export type VideoResolution = "480p" | "720p" | "1080p";
export type VideoAspectRatio = "16:9" | "9:16" | "1:1" | "4:3" | "3:4" | "21:9";

export type JobStatus = "pending" | "processing" | "completed" | "failed";

export interface HealthResponse {
  status: string;
  database_configured: boolean;
  redis_connected: boolean;
  queue_mode?: "redis" | "in-process";
}

export interface VideoGeneratePayload {
  model?: VideoModel;
  prompt: string;
  duration?: 5 | 10;
  resolution?: VideoResolution;
  aspect_ratio?: VideoAspectRatio;
  image_url?: string;
  camera_fixed?: boolean;
  seed?: number;
  enable_safety_checker?: boolean;
  callback_url?: string;
  output_video?: string;
}

export interface VideoJobSubmitResponse {
  job_id: string;
  model: string;
  status: JobStatus;
  created_at: string;
}

export interface VideoJobResponse {
  job_id: string;
  model: string;
  status: JobStatus;
  prompt?: string | null;
  external_task_id?: string | null;
  output_video?: string | null;
  remote_video_url?: string | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SwapJobPayload {
  source_image: string;
  target_video: string;
  output_video?: string;
}

export interface SwapJobSubmitResponse {
  job_id: string;
  status: JobStatus;
  created_at: string;
}

export interface SwapJobResponse {
  job_id: string;
  status: JobStatus;
  source_image?: string | null;
  target_video?: string | null;
  output_video?: string | null;
  error_message?: string | null;
  created_at: string;
  updated_at: string;
}

export interface BackendAssetsResponse {
  images: string[];
  videos: string[];
  outputs: string[];
  uploads?: string[];
}

export interface UploadImageResponse {
  path: string;
  url: string;
  filename: string;
}

export class BackendApiError extends Error {
  status?: number;
  isNetworkError: boolean;

  constructor(message: string, options?: { status?: number; isNetworkError?: boolean }) {
    super(message);
    this.name = "BackendApiError";
    this.status = options?.status;
    this.isNetworkError = Boolean(options?.isNetworkError);
  }
}

/**
 * Normalizes a user-supplied backend / tunnel URL.
 * Accepts full URLs, bare hostnames (e.g. `abc.trycloudflare.com`), or `localhost:8000`.
 */
export function normalizeBackendUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|\d+\.\d+\.\d+\.\d+)(:\d+)?(\/|$)/i.test(trimmed)) {
    return `http://${trimmed}`;
  }
  return `https://${trimmed}`;
}

export function getBackendHostLabel(url: string): string {
  const normalized = normalizeBackendUrl(url);
  if (!normalized) return "Same origin";
  try {
    const parsed = new URL(normalized);
    return parsed.host;
  } catch {
    return normalized;
  }
}

export function resolveMediaUrl(backendUrl: string, path?: string | null): string | null {
  if (!path) return null;
  const trimmed = path.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  const base = normalizeBackendUrl(backendUrl);
  const rel = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return base ? `${base}${rel}` : rel;
}

function buildHeaders(backendUrl: string, hasJsonBody: boolean): HeadersInit {
  const headers: Record<string, string> = {};
  if (hasJsonBody) {
    headers["Content-Type"] = "application/json";
  }
  try {
    const rawToken = localStorage.getItem("umeed.token");
    if (rawToken) {
      const token = JSON.parse(rawToken) as string | null;
      if (token) headers["Authorization"] = `Bearer ${token}`;
    }
  } catch {
    // ignore invalid localStorage token
  }
  try {
    const parsed = new URL(normalizeBackendUrl(backendUrl) || window.location.origin);
    if (parsed.hostname.includes("ngrok")) {
      headers["ngrok-skip-browser-warning"] = "true";
    }
  } catch {
    // Ignore malformed URLs here; fetch will surface the error cleanly.
  }
  return headers;
}

function formatFastApiDetail(body: unknown, fallback: string): string {
  if (!body || typeof body !== "object") return fallback;
  const detail = (body as { detail?: unknown }).detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  if (Array.isArray(detail) && detail.length > 0) {
    return detail
      .map((item) => {
        if (typeof item === "string") return item;
        if (item && typeof item === "object") {
          const loc = Array.isArray((item as { loc?: unknown }).loc)
            ? (item as { loc: unknown[] }).loc.filter((p) => p !== "body").join(".")
            : "";
          const msg = String((item as { msg?: unknown }).msg ?? "Invalid value");
          return loc ? `${loc}: ${msg}` : msg;
        }
        return String(item);
      })
      .join(" · ");
  }
  return fallback;
}

async function apiFetch<T>(
  backendUrl: string,
  path: string,
  init?: RequestInit & { timeoutMs?: number }
): Promise<T> {
  const base = normalizeBackendUrl(backendUrl);
  const url = `${base}${path.startsWith("/") ? path : `/${path}`}`;
  const hasJsonBody = typeof init?.body === "string";

  const controller = new AbortController();
  const timeoutMs = init?.timeoutMs ?? 20000;
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  const externalSignal = init?.signal;
  const onExternalAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      window.clearTimeout(timer);
      throw new DOMException("Aborted", "AbortError");
    }
    externalSignal.addEventListener("abort", onExternalAbort, { once: true });
  }

  try {
    const res = await fetch(url, {
      ...init,
      signal: controller.signal,
      headers: {
        ...buildHeaders(base, hasJsonBody),
        ...(init?.headers ?? {}),
      },
    });

    const contentType = res.headers.get("content-type") ?? "";
    const isJson = contentType.includes("application/json");
    const parsedBody = isJson ? await res.json().catch(() => null) : await res.text().catch(() => "");

    if (!res.ok) {
      const fallback = `Backend returned HTTP ${res.status}`;
      const message = isJson
        ? formatFastApiDetail(parsedBody, fallback)
        : typeof parsedBody === "string" && parsedBody.trim() && !parsedBody.includes("<!DOCTYPE")
          ? parsedBody.slice(0, 200)
          : fallback;
      throw new BackendApiError(message, { status: res.status });
    }

    if (!isJson) {
      throw new BackendApiError(
        "Unexpected non-JSON response from backend. Double-check the tunnel URL.",
        { status: res.status }
      );
    }

    return parsedBody as T;
  } catch (err) {
    if (err instanceof BackendApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      if (externalSignal?.aborted) throw err;
      throw new BackendApiError(
        "Request to the story server timed out. Check that your backend or tunnel is running.",
        { isNetworkError: true }
      );
    }
    throw new BackendApiError(
      "Couldn't reach the story server. Verify your backend or tunnel URL is active.",
      { isNetworkError: true }
    );
  } finally {
    window.clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

export async function checkBackendHealth(
  backendUrl: string,
  signal?: AbortSignal
): Promise<HealthResponse> {
  return apiFetch<HealthResponse>(backendUrl, "/health", { method: "GET", signal, timeoutMs: 8000 });
}

export async function createVideoStoryJob(
  backendUrl: string,
  payload: VideoGeneratePayload
): Promise<VideoJobSubmitResponse> {
  return apiFetch<VideoJobSubmitResponse>(backendUrl, "/videos", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 25000,
  });
}

export async function getVideoStoryJob(
  backendUrl: string,
  jobId: string,
  options?: { wait?: boolean; signal?: AbortSignal }
): Promise<VideoJobResponse> {
  const qs = options?.wait ? "?wait=true" : "";
  return apiFetch<VideoJobResponse>(backendUrl, `/videos/${encodeURIComponent(jobId)}${qs}`, {
    method: "GET",
    signal: options?.signal,
    timeoutMs: options?.wait ? 40000 : 12000,
  });
}

export async function createFaceSwapJob(
  backendUrl: string,
  payload: SwapJobPayload
): Promise<SwapJobSubmitResponse> {
  return apiFetch<SwapJobSubmitResponse>(backendUrl, "/jobs", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 25000,
  });
}

export async function getFaceSwapJob(
  backendUrl: string,
  jobId: string,
  options?: { wait?: boolean; signal?: AbortSignal }
): Promise<SwapJobResponse> {
  const qs = options?.wait ? "?wait=true" : "";
  return apiFetch<SwapJobResponse>(backendUrl, `/jobs/${encodeURIComponent(jobId)}${qs}`, {
    method: "GET",
    signal: options?.signal,
    timeoutMs: options?.wait ? 40000 : 12000,
  });
}

export async function listBackendAssets(
  backendUrl: string,
  signal?: AbortSignal
): Promise<BackendAssetsResponse | null> {
  try {
    return await apiFetch<BackendAssetsResponse>(backendUrl, "/assets", {
      method: "GET",
      signal,
      timeoutMs: 8000,
    });
  } catch (err) {
    if (err instanceof BackendApiError && (err.status === 404 || err.status === 405)) {
      return null;
    }
    throw err;
  }
}

export async function listVideoJobs(
  backendUrl: string,
  signal?: AbortSignal
): Promise<VideoJobResponse[] | null> {
  try {
    return await apiFetch<VideoJobResponse[]>(backendUrl, "/videos", {
      method: "GET",
      signal,
      timeoutMs: 10000,
    });
  } catch (err) {
    if (err instanceof BackendApiError && (err.status === 404 || err.status === 405)) {
      return null;
    }
    throw err;
  }
}

export async function listFaceSwapJobs(
  backendUrl: string,
  signal?: AbortSignal
): Promise<SwapJobResponse[] | null> {
  try {
    return await apiFetch<SwapJobResponse[]>(backendUrl, "/jobs", {
      method: "GET",
      signal,
      timeoutMs: 10000,
    });
  } catch (err) {
    if (err instanceof BackendApiError && (err.status === 404 || err.status === 405)) {
      return null;
    }
    throw err;
  }
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const commaIdx = result.indexOf(",");
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Could not read selected image file."));
    reader.readAsDataURL(file);
  });
}

export async function uploadChildPhoto(
  backendUrl: string,
  file: File
): Promise<UploadImageResponse> {
  const data_base64 = await fileToBase64(file);
  return apiFetch<UploadImageResponse>(backendUrl, "/uploads", {
    method: "POST",
    body: JSON.stringify({
      filename: file.name,
      data_base64,
    }),
    timeoutMs: 30000,
  });
}

export interface ChainJobPayload {
  source_image: string;
  prompt: string;
  model?: VideoModel;
  duration?: 5 | 10;
  resolution?: VideoResolution;
  aspect_ratio?: VideoAspectRatio;
  output_video?: string;
}

export async function createChainedStoryJob(
  backendUrl: string,
  payload: ChainJobPayload
): Promise<SwapJobSubmitResponse> {
  return apiFetch<SwapJobSubmitResponse>(backendUrl, "/jobs/chain", {
    method: "POST",
    body: JSON.stringify(payload),
    timeoutMs: 25000,
  });
}
