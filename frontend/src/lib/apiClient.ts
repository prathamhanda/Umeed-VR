import { normalizeBackendUrl } from "./storyApi";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: "parent" | "therapist" | "educator";
  consent_accepted: boolean;
  accessibility: {
    fontSize: "default" | "large" | "xl";
    reducedMotion: boolean;
    highContrast: boolean;
    soundEnabled: boolean;
  };
}

export interface ApiChildProfile {
  id: string;
  name: string;
  age: number;
  diagnosis: string;
  preferredLanguage: string;
  sensoryPreferences: string[];
  avatarColor: "coral" | "yellow" | "sage";
}

export interface ApiVrSession {
  id: string;
  childId: string;
  scenarioId: string;
  title: string;
  language: string;
  durationSec: number;
  comfortRating: number;
  notes?: string | null;
  completed: boolean;
  createdAt: string;
}

export interface ApiAtecEntry {
  id: string;
  childId: string;
  speechScore: number;
  sociabilityScore: number;
  sensoryScore: number;
  healthScore: number;
  totalScore: number;
  notes?: string | null;
  createdAt: string;
}

export interface ApiMessage {
  id: string;
  childId: string;
  senderName: string;
  senderRole: string;
  body: string;
  createdAt: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
  children: ApiChildProfile[];
}

export async function apiRequest<T>(
  backendUrl: string,
  path: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const base = normalizeBackendUrl(backendUrl);
  const url = base ? `${base}${path}` : path;
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }
  const resp = await fetch(url, { ...options, headers });
  if (!resp.ok) {
    let msg = `Request failed (${resp.status})`;
    try {
      const data = await resp.json();
      if (data?.detail) {
        msg = typeof data.detail === "string" ? data.detail : JSON.stringify(data.detail);
      }
    } catch {
      // ignore non-json error body
    }
    throw new Error(msg);
  }
  if (resp.status === 204) return undefined as T;
  return (await resp.json()) as T;
}

export const registerApi = (
  backendUrl: string,
  payload: { name: string; email: string; password: string; role: string }
) =>
  apiRequest<AuthResponse>(backendUrl, "/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const loginApi = (
  backendUrl: string,
  payload: { email: string; password: string }
) =>
  apiRequest<AuthResponse>(backendUrl, "/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });

export const fetchMeApi = (backendUrl: string, token: string) =>
  apiRequest<{ user: AuthUser; children: ApiChildProfile[] }>(backendUrl, "/api/auth/me", {
    token,
  });

export const patchConsentApi = (backendUrl: string, token: string, consent_accepted: boolean) =>
  apiRequest<{ user: AuthUser }>(backendUrl, "/api/auth/consent", {
    method: "PATCH",
    token,
    body: JSON.stringify({ consent_accepted }),
  });

export const patchAccessibilityApi = (
  backendUrl: string,
  token: string,
  patch: Partial<AuthUser["accessibility"]>
) =>
  apiRequest<{ user: AuthUser }>(backendUrl, "/api/auth/accessibility", {
    method: "PATCH",
    token,
    body: JSON.stringify(patch),
  });

export const createChildApi = (
  backendUrl: string,
  token: string,
  payload: Omit<ApiChildProfile, "id">
) =>
  apiRequest<ApiChildProfile>(backendUrl, "/api/children", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });

export const fetchStoriesApi = (backendUrl: string, token: string) =>
  apiRequest<Record<string, unknown>[]>(backendUrl, "/api/stories", { token });

export const createStoryApi = (
  backendUrl: string,
  token: string,
  payload: Record<string, unknown>
) =>
  apiRequest<Record<string, unknown>>(backendUrl, "/api/stories", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });

export const patchStoryApi = (
  backendUrl: string,
  token: string,
  storyId: string,
  patch: Record<string, unknown>
) =>
  apiRequest<Record<string, unknown>>(backendUrl, `/api/stories/${encodeURIComponent(storyId)}`, {
    method: "PATCH",
    token,
    body: JSON.stringify(patch),
  });

export const deleteStoryApi = (backendUrl: string, token: string, storyId: string) =>
  apiRequest<void>(backendUrl, `/api/stories/${encodeURIComponent(storyId)}`, {
    method: "DELETE",
    token,
  });

export const fetchVrSessionsApi = (backendUrl: string, token: string) =>
  apiRequest<ApiVrSession[]>(backendUrl, "/api/vr-sessions", { token });

export const createVrSessionApi = (
  backendUrl: string,
  token: string,
  payload: Omit<ApiVrSession, "id" | "createdAt">
) =>
  apiRequest<ApiVrSession>(backendUrl, "/api/vr-sessions", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });

export const fetchAtecApi = (backendUrl: string, token: string) =>
  apiRequest<ApiAtecEntry[]>(backendUrl, "/api/atec", { token });

export const createAtecApi = (
  backendUrl: string,
  token: string,
  payload: Omit<ApiAtecEntry, "id" | "totalScore" | "createdAt">
) =>
  apiRequest<ApiAtecEntry>(backendUrl, "/api/atec", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });

export const fetchMessagesApi = (backendUrl: string, token: string) =>
  apiRequest<ApiMessage[]>(backendUrl, "/api/messages", { token });

export const createMessageApi = (
  backendUrl: string,
  token: string,
  payload: { childId: string; body: string }
) =>
  apiRequest<ApiMessage>(backendUrl, "/api/messages", {
    method: "POST",
    token,
    body: JSON.stringify(payload),
  });

export const exportUserDataApi = (backendUrl: string, token: string) =>
  apiRequest<Record<string, unknown>>(backendUrl, "/api/auth/export", { token });

export const deleteUserAccountApi = (backendUrl: string, token: string) =>
  apiRequest<void>(backendUrl, "/api/auth/account", {
    method: "DELETE",
    token,
  });
