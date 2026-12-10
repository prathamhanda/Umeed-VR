import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { GeneratedStory, Role } from "../mock/data";
import { CHILDREN, STORIES } from "../mock/data";
import {
  BackendApiError,
  checkBackendHealth,
  DEFAULT_BACKEND_URL,
  normalizeBackendUrl,
  type HealthResponse,
  type JobStatus,
} from "./storyApi";
import { getSimulatedSwapProgress, type SimulatedSwapMeta } from "./faceSwapPresets";

interface Session {
  name: string;
  email: string;
  role: Role;
}

interface AccessibilitySettings {
  fontSize: "default" | "large" | "xl";
  reducedMotion: boolean;
  highContrast: boolean;
  soundEnabled: boolean;
}

export interface StoryItem extends GeneratedStory {
  backendJobId?: string;
  jobKind?: "video" | "swap";
  status?: JobStatus;
  model?: string;
  prompt?: string;
  duration?: number;
  aspectRatio?: string;
  sourceImage?: string;
  targetVideo?: string;
  outputVideo?: string | null;
  remoteVideoUrl?: string | null;
  externalTaskId?: string | null;
  errorMessage?: string | null;
  notes?: string[];
  isSample?: boolean;
  simulatedSwap?: SimulatedSwapMeta;
}

export interface BackendHealthState {
  status: "idle" | "checking" | "connected" | "error";
  data?: HealthResponse;
  error?: string;
  checkedAt?: number;
}

interface AppState {
  session: Session | null;
  login: (session: Session) => void;
  logout: () => void;
  activeChildId: string;
  setActiveChildId: (id: string) => void;
  accessibility: AccessibilitySettings;
  updateAccessibility: (patch: Partial<AccessibilitySettings>) => void;
  onboardingComplete: boolean;
  completeOnboarding: () => void;
  backendUrl: string;
  setBackendUrl: (url: string) => void;
  resetBackendUrl: () => void;
  backendHealth: BackendHealthState;
  checkConnection: (overrideUrl?: string) => Promise<boolean>;
  stories: StoryItem[];
  addStory: (story: StoryItem) => void;
  updateStory: (id: string, patch: Partial<StoryItem>) => void;
  deleteStory: (id: string) => void;
  toggleFavoriteStory: (id: string) => void;
  setStoryReaction: (id: string, reaction: string) => void;
  addStoryNote: (id: string, note: string) => void;
}

const defaultAccessibility: AccessibilitySettings = {
  fontSize: "default",
  reducedMotion: false,
  highContrast: false,
  soundEnabled: true,
};

const SEED_STORIES: StoryItem[] = STORIES.map((s) => ({
  ...s,
  status: "completed",
  isSample: true,
}));

const AppContext = createContext<AppState | null>(null);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadInitialBackendUrl(): string {
  try {
    const params = new URLSearchParams(window.location.search);
    const fromQuery = params.get("backend") ?? params.get("backendUrl");
    if (fromQuery && fromQuery.trim()) {
      const normalized = normalizeBackendUrl(fromQuery);
      localStorage.setItem("umeed.backendUrl", JSON.stringify(normalized));
      return normalized;
    }
  } catch {
    // Ignore URL parsing errors
  }
  const saved = load<string | null>("umeed.backendUrl", null);
  if (saved === null) return DEFAULT_BACKEND_URL;
  const normalized = normalizeBackendUrl(saved);
  if (normalized === "http://localhost:8000" || normalized === "http://127.0.0.1:8000") {
    return DEFAULT_BACKEND_URL;
  }
  return normalized;
}

function reconcileSimulatedSwaps(list: StoryItem[], now = Date.now()): StoryItem[] {
  let changed = false;
  const next = list.map((item) => {
    if (!item.simulatedSwap || item.status === "completed" || item.status === "failed") {
      return item;
    }
    const prog = getSimulatedSwapProgress(item.simulatedSwap, now);
    if (prog.isComplete) {
      changed = true;
      return {
        ...item,
        status: "completed" as const,
        outputVideo: item.simulatedSwap.resultOutputVideo,
        errorMessage: null,
      };
    }
    if (item.status !== prog.status) {
      changed = true;
      return { ...item, status: prog.status };
    }
    return item;
  });
  return changed ? next : list;
}

function loadInitialStories(): StoryItem[] {
  const saved = load<StoryItem[] | null>("umeed.stories", null);
  if (!saved || !Array.isArray(saved) || saved.length === 0) {
    return SEED_STORIES;
  }
  const existingIds = new Set(saved.map((s) => s.id));
  const missingSeeds = SEED_STORIES.filter((s) => !existingIds.has(s.id));
  return reconcileSimulatedSwaps([...saved, ...missingSeeds]);
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => load("umeed.session", null));
  const [activeChildId, setActiveChildId] = useState<string>(() => load("umeed.activeChild", CHILDREN[0].id));
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(() =>
    load("umeed.accessibility", defaultAccessibility)
  );
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(() => load("umeed.onboarded", false));
  const [backendUrl, setBackendUrlState] = useState<string>(loadInitialBackendUrl);
  const [backendHealth, setBackendHealth] = useState<BackendHealthState>({ status: "checking" });
  const [stories, setStories] = useState<StoryItem[]>(loadInitialStories);

  useEffect(() => {
    localStorage.setItem("umeed.session", JSON.stringify(session));
  }, [session]);
  useEffect(() => {
    localStorage.setItem("umeed.activeChild", JSON.stringify(activeChildId));
  }, [activeChildId]);
  useEffect(() => {
    localStorage.setItem("umeed.accessibility", JSON.stringify(accessibility));
    const html = document.documentElement;
    html.classList.toggle("text-large", accessibility.fontSize === "large");
    html.classList.toggle("text-xl", accessibility.fontSize === "xl");
    html.classList.toggle("reduce-motion", accessibility.reducedMotion);
    html.classList.toggle("high-contrast", accessibility.highContrast);
  }, [accessibility]);
  useEffect(() => {
    localStorage.setItem("umeed.onboarded", JSON.stringify(onboardingComplete));
  }, [onboardingComplete]);
  useEffect(() => {
    localStorage.setItem("umeed.backendUrl", JSON.stringify(backendUrl));
  }, [backendUrl]);
  useEffect(() => {
    localStorage.setItem("umeed.stories", JSON.stringify(stories));
  }, [stories]);

  const hasActiveSimulatedSwap = stories.some(
    (s) => s.simulatedSwap && s.status !== "completed" && s.status !== "failed"
  );

  useEffect(() => {
    if (!hasActiveSimulatedSwap) return;
    const timer = window.setInterval(() => {
      setStories((prev) => reconcileSimulatedSwaps(prev, Date.now()));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveSimulatedSwap]);

  const checkConnection = useCallback(
    async (overrideUrl?: string): Promise<boolean> => {
      const target = normalizeBackendUrl(overrideUrl ?? backendUrl);
      setBackendHealth((prev) => ({ ...prev, status: "checking", error: undefined }));
      try {
        const data = await checkBackendHealth(target);
        setBackendHealth({ status: "connected", data, checkedAt: Date.now() });
        return true;
      } catch (err) {
        const message =
          err instanceof BackendApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Could not reach backend service.";
        setBackendHealth({ status: "error", error: message, checkedAt: Date.now() });
        return false;
      }
    },
    [backendUrl]
  );

  const setBackendUrl = useCallback((url: string) => {
    setBackendHealth({ status: "checking" });
    setBackendUrlState(normalizeBackendUrl(url));
  }, []);

  const resetBackendUrl = useCallback(() => {
    setBackendHealth({ status: "checking" });
    setBackendUrlState(DEFAULT_BACKEND_URL);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    checkBackendHealth(backendUrl, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) {
          setBackendHealth({ status: "connected", data, checkedAt: Date.now() });
        }
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const message =
          err instanceof BackendApiError
            ? err.message
            : err instanceof Error
              ? err.message
              : "Could not reach backend service.";
        setBackendHealth({ status: "error", error: message, checkedAt: Date.now() });
      });
    return () => controller.abort();
  }, [backendUrl]);

  const addStory = useCallback((story: StoryItem) => {
    setStories((prev) => {
      const exists = prev.some((item) => item.id === story.id);
      if (exists) {
        return prev.map((item) => (item.id === story.id ? { ...item, ...story } : item));
      }
      return [story, ...prev];
    });
  }, []);

  const updateStory = useCallback((id: string, patch: Partial<StoryItem>) => {
    setStories((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }, []);

  const deleteStory = useCallback((id: string) => {
    setStories((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toggleFavoriteStory = useCallback((id: string) => {
    setStories((prev) => prev.map((item) => (item.id === id ? { ...item, favorite: !item.favorite } : item)));
  }, []);

  const setStoryReaction = useCallback((id: string, reaction: string) => {
    setStories((prev) => prev.map((item) => (item.id === id ? { ...item, reaction } : item)));
  }, []);

  const addStoryNote = useCallback((id: string, note: string) => {
    const trimmed = note.trim();
    if (!trimmed) return;
    setStories((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, notes: [trimmed, ...(item.notes ?? [])] } : item
      )
    );
  }, []);

  const value: AppState = {
    session,
    login: setSession,
    logout: () => setSession(null),
    activeChildId,
    setActiveChildId,
    accessibility,
    updateAccessibility: (patch) => setAccessibility((prev) => ({ ...prev, ...patch })),
    onboardingComplete,
    completeOnboarding: () => setOnboardingComplete(true),
    backendUrl,
    setBackendUrl,
    resetBackendUrl,
    backendHealth,
    checkConnection,
    stories,
    addStory,
    updateStory,
    deleteStory,
    toggleFavoriteStory,
    setStoryReaction,
    addStoryNote,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
