import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { ChildProfile, GeneratedStory, Role } from "../mock/data";
import { CHILDREN, STORIES } from "../mock/data";
import {
  BackendApiError,
  checkBackendHealth,
  DEFAULT_BACKEND_URL,
  normalizeBackendUrl,
  type HealthResponse,
  type JobStatus,
} from "./storyApi";
import {
  createAtecApi,
  createChildApi,
  createMessageApi,
  createStoryApi,
  createVrSessionApi,
  deleteStoryApi,
  deleteUserAccountApi,
  exportUserDataApi,
  fetchAtecApi,
  fetchMeApi,
  fetchMessagesApi,
  fetchStoriesApi,
  fetchVrSessionsApi,
  loginApi,
  patchAccessibilityApi,
  patchConsentApi,
  patchStoryApi,
  registerApi,
  type ApiAtecEntry,
  type ApiChildProfile,
  type ApiMessage,
  type ApiVrSession,
} from "./apiClient";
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
  status: "idle" | "checking" | "waking" | "connected" | "error";
  data?: HealthResponse;
  error?: string;
  checkedAt?: number;
}

interface AppState {
  session: Session | null;
  token: string | null;
  login: (session: Session) => void;
  loginWithBackend: (email: string, password: string) => Promise<void>;
  registerWithBackend: (name: string, email: string, password: string, role: Role) => Promise<void>;
  logout: () => void;
  consentAccepted: boolean;
  acceptConsent: () => Promise<void>;
  exportMyData: () => Promise<Record<string, unknown>>;
  deleteMyAccount: () => Promise<void>;
  childrenList: ChildProfile[];
  addChild: (child: Omit<ChildProfile, "id"> & { preferredLanguage?: string }) => Promise<ChildProfile>;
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
  vrSessions: ApiVrSession[];
  addVrSession: (payload: Omit<ApiVrSession, "id" | "createdAt">) => Promise<void>;
  atecEntries: ApiAtecEntry[];
  addAtecEntry: (payload: Omit<ApiAtecEntry, "id" | "totalScore" | "createdAt">) => Promise<void>;
  messages: ApiMessage[];
  addMessage: (childId: string, body: string) => Promise<void>;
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

function mapApiChild(c: ApiChildProfile): ChildProfile {
  const diagParts = c.diagnosis
    .split(",")
    .map((s) => s.trim())
    .filter((s): s is "Autism" | "ADHD" | "Cerebral Palsy" =>
      s === "Autism" || s === "ADHD" || s === "Cerebral Palsy"
    );
  return {
    id: c.id,
    name: c.name,
    age: c.age,
    diagnosis: diagParts.length > 0 ? diagParts : ["Autism"],
    sensoryPreferences: c.sensoryPreferences ?? [],
    photoConsent: true,
    avatarColor: c.avatarColor ?? "coral",
    focusArea: "Social learning",
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(() => load("umeed.session", null));
  const [token, setToken] = useState<string | null>(() => load("umeed.token", null));
  const [childrenList, setChildrenList] = useState<ChildProfile[]>(() => load("umeed.children", CHILDREN));
  const [activeChildId, setActiveChildId] = useState<string>(() => load("umeed.activeChild", CHILDREN[0].id));
  const [accessibility, setAccessibility] = useState<AccessibilitySettings>(() =>
    load("umeed.accessibility", defaultAccessibility)
  );
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(() => load("umeed.onboarded", false));
  const [consentAccepted, setConsentAccepted] = useState<boolean>(() => load("umeed.consent", false));
  const [backendUrl, setBackendUrlState] = useState<string>(loadInitialBackendUrl);
  const [backendHealth, setBackendHealth] = useState<BackendHealthState>({ status: "checking" });
  const [stories, setStories] = useState<StoryItem[]>(loadInitialStories);
  const [vrSessions, setVrSessions] = useState<ApiVrSession[]>(() => load("umeed.vrSessions", []));
  const [atecEntries, setAtecEntries] = useState<ApiAtecEntry[]>(() => load("umeed.atec", []));
  const [messages, setMessages] = useState<ApiMessage[]>(() => load("umeed.messages", []));

  useEffect(() => {
    localStorage.setItem("umeed.session", JSON.stringify(session));
  }, [session]);
  useEffect(() => {
    localStorage.setItem("umeed.token", JSON.stringify(token));
  }, [token]);
  useEffect(() => {
    localStorage.setItem("umeed.children", JSON.stringify(childrenList));
  }, [childrenList]);
  useEffect(() => {
    localStorage.setItem("umeed.activeChild", JSON.stringify(activeChildId));
  }, [activeChildId]);
  useEffect(() => {
    localStorage.setItem("umeed.vrSessions", JSON.stringify(vrSessions));
  }, [vrSessions]);
  useEffect(() => {
    localStorage.setItem("umeed.atec", JSON.stringify(atecEntries));
  }, [atecEntries]);
  useEffect(() => {
    localStorage.setItem("umeed.messages", JSON.stringify(messages));
  }, [messages]);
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
    localStorage.setItem("umeed.consent", JSON.stringify(consentAccepted));
  }, [consentAccepted]);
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
    let retryTimer: number | undefined;
    let attempts = 0;
    const maxWakeAttempts = 8;

    // If initial /health takes > 2.5s, surface a subtle "waking" state for sleeping free-tier servers
    const slowTimer = window.setTimeout(() => {
      if (!controller.signal.aborted) {
        setBackendHealth((prev) =>
          prev.status === "checking" ? { ...prev, status: "waking" } : prev
        );
      }
    }, 2500);

    function runCheck() {
      checkBackendHealth(backendUrl, controller.signal)
        .then((data) => {
          window.clearTimeout(slowTimer);
          if (!controller.signal.aborted) {
            setBackendHealth({ status: "connected", data, checkedAt: Date.now() });
          }
        })
        .catch((err) => {
          if (controller.signal.aborted) return;
          attempts += 1;
          const status = err instanceof BackendApiError ? err.status : undefined;
          const isWakeable =
            attempts < maxWakeAttempts &&
            (status === 502 || status === 503 || status === 504 || Boolean(err instanceof BackendApiError && err.isNetworkError));

          if (isWakeable) {
            setBackendHealth({ status: "waking", checkedAt: Date.now() });
            retryTimer = window.setTimeout(runCheck, 5000);
            return;
          }

          window.clearTimeout(slowTimer);
          const message =
            err instanceof BackendApiError
              ? err.message
              : err instanceof Error
                ? err.message
                : "Could not reach backend service.";
          setBackendHealth({ status: "error", error: message, checkedAt: Date.now() });
        });
    }

    runCheck();
    return () => {
      controller.abort();
      window.clearTimeout(slowTimer);
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
    };
  }, [backendUrl]);

  const hydrateFromBackend = useCallback(
    async (authToken: string, targetUrl: string) => {
      try {
        const me = await fetchMeApi(targetUrl, authToken);
        setSession({
          name: me.user.name,
          email: me.user.email,
          role: me.user.role === "therapist" ? "therapist" : "parent",
        });
        setConsentAccepted(Boolean(me.user.consent_accepted));
        if (me.user.accessibility) {
          setAccessibility(me.user.accessibility);
        }
        if (me.children.length > 0) {
          const mapped = me.children.map(mapApiChild);
          setChildrenList(mapped);
          setActiveChildId((prev) => (mapped.some((c) => c.id === prev) ? prev : mapped[0].id));
          setOnboardingComplete(true);
        } else {
          setChildrenList([]);
        }
        const [remoteStories, remoteVr, remoteAtec, remoteMsgs] = await Promise.all([
          fetchStoriesApi(targetUrl, authToken).catch(() => []),
          fetchVrSessionsApi(targetUrl, authToken).catch(() => []),
          fetchAtecApi(targetUrl, authToken).catch(() => []),
          fetchMessagesApi(targetUrl, authToken).catch(() => []),
        ]);
        if (Array.isArray(remoteStories) && remoteStories.length > 0) {
          setStories([...(remoteStories as unknown as StoryItem[]), ...SEED_STORIES]);
        }
        if (Array.isArray(remoteVr)) setVrSessions(remoteVr);
        if (Array.isArray(remoteAtec)) setAtecEntries(remoteAtec);
        if (Array.isArray(remoteMsgs)) setMessages(remoteMsgs);
      } catch {
        // Keep local state if token is expired or backend is offline
      }
    },
    []
  );

  useEffect(() => {
    if (token && backendHealth.status === "connected") {
      void hydrateFromBackend(token, backendUrl);
    }
  }, [token, backendHealth.status, backendUrl, hydrateFromBackend]);

  const loginWithBackend = useCallback(
    async (email: string, password: string) => {
      const res = await loginApi(backendUrl, { email, password });
      setToken(res.access_token);
      setSession({
        name: res.user.name,
        email: res.user.email,
        role: res.user.role === "therapist" ? "therapist" : "parent",
      });
      setConsentAccepted(Boolean(res.user.consent_accepted));
      if (res.user.accessibility) setAccessibility(res.user.accessibility);
      if (res.children.length > 0) {
        const mapped = res.children.map(mapApiChild);
        setChildrenList(mapped);
        setActiveChildId(mapped[0].id);
        setOnboardingComplete(true);
      } else {
        setChildrenList([]);
        setOnboardingComplete(false);
      }
      await hydrateFromBackend(res.access_token, backendUrl);
    },
    [backendUrl, hydrateFromBackend]
  );

  const registerWithBackend = useCallback(
    async (name: string, email: string, password: string, role: Role) => {
      const res = await registerApi(backendUrl, { name, email, password, role });
      setToken(res.access_token);
      setSession({
        name: res.user.name,
        email: res.user.email,
        role: res.user.role === "therapist" ? "therapist" : "parent",
      });
      setConsentAccepted(false);
      setChildrenList([]);
      setOnboardingComplete(false);
    },
    [backendUrl]
  );

  const logout = useCallback(() => {
    setToken(null);
    setSession(null);
    setConsentAccepted(false);
    setOnboardingComplete(false);
    setChildrenList(CHILDREN);
    setActiveChildId(CHILDREN[0].id);
  }, []);

  const acceptConsent = useCallback(async () => {
    setConsentAccepted(true);
    if (token) {
      await patchConsentApi(backendUrl, token, true).catch(() => {});
    }
  }, [backendUrl, token]);

  const exportMyData = useCallback(async (): Promise<Record<string, unknown>> => {
    if (token && backendHealth.status === "connected") {
      return await exportUserDataApi(backendUrl, token);
    }
    return {
      user: session,
      children: childrenList,
      stories: stories.filter((s) => !s.isSample),
      vrSessions,
      atecEntries,
      messages,
    };
  }, [atecEntries, backendHealth.status, backendUrl, childrenList, messages, session, stories, token, vrSessions]);

  const deleteMyAccount = useCallback(async () => {
    if (token && backendHealth.status === "connected") {
      await deleteUserAccountApi(backendUrl, token);
    }
    localStorage.clear();
    setToken(null);
    setSession(null);
    setConsentAccepted(false);
    setOnboardingComplete(false);
    setChildrenList(CHILDREN);
    setActiveChildId(CHILDREN[0].id);
    setStories(SEED_STORIES);
    setVrSessions([]);
    setAtecEntries([]);
    setMessages([]);
  }, [backendHealth.status, backendUrl, token]);

  const addChild = useCallback(
    async (child: Omit<ChildProfile, "id"> & { preferredLanguage?: string }): Promise<ChildProfile> => {
      if (token) {
        try {
          const created = await createChildApi(backendUrl, token, {
            name: child.name,
            age: child.age,
            diagnosis: child.diagnosis.join(", ") || "Autism",
            preferredLanguage: child.preferredLanguage ?? "hinglish",
            sensoryPreferences: child.sensoryPreferences,
            avatarColor: child.avatarColor,
          });
          const mapped = mapApiChild(created);
          setChildrenList((prev) => [...prev, mapped]);
          setActiveChildId(mapped.id);
          return mapped;
        } catch {
          // fall back to local
        }
      }
      const localChild: ChildProfile = { ...child, id: `child-${Date.now()}` };
      setChildrenList((prev) => [...prev, localChild]);
      setActiveChildId(localChild.id);
      return localChild;
    },
    [backendUrl, token]
  );

  const addStory = useCallback(
    (story: StoryItem) => {
      setStories((prev) => {
        const exists = prev.some((item) => item.id === story.id);
        if (exists) {
          return prev.map((item) => (item.id === story.id ? { ...item, ...story } : item));
        }
        return [story, ...prev];
      });
      if (token && !story.isSample) {
        void createStoryApi(backendUrl, token, {
          id: story.id,
          childId: story.childId,
          title: story.title,
          skillArea: story.skillArea,
          scenario: story.thumbnail ?? "birthday",
          templateId: story.templateId,
          jobKind: story.jobKind ?? "video",
          backendJobId: story.backendJobId,
          status: story.status ?? "pending",
          model: story.model,
          prompt: story.prompt,
          duration: story.duration ?? 8,
          aspectRatio: story.aspectRatio,
          sourceImage: story.sourceImage,
          targetVideo: story.targetVideo,
          outputVideo: story.outputVideo,
          remoteVideoUrl: story.remoteVideoUrl,
          externalTaskId: story.externalTaskId,
          errorMessage: story.errorMessage,
          accent: story.accent,
        }).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const updateStory = useCallback(
    (id: string, patch: Partial<StoryItem>) => {
      setStories((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
      if (token) {
        void patchStoryApi(backendUrl, token, id, patch as Record<string, unknown>).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const deleteStory = useCallback(
    (id: string) => {
      setStories((prev) => prev.filter((item) => item.id !== id));
      if (token) {
        void deleteStoryApi(backendUrl, token, id).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const toggleFavoriteStory = useCallback(
    (id: string) => {
      let nextFav = false;
      setStories((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            nextFav = !item.favorite;
            return { ...item, favorite: nextFav };
          }
          return item;
        })
      );
      if (token) {
        void patchStoryApi(backendUrl, token, id, { favorite: nextFav }).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const setStoryReaction = useCallback(
    (id: string, reaction: string) => {
      setStories((prev) => prev.map((item) => (item.id === id ? { ...item, reaction } : item)));
      if (token) {
        void patchStoryApi(backendUrl, token, id, { reaction }).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const addStoryNote = useCallback(
    (id: string, note: string) => {
      const trimmed = note.trim();
      if (!trimmed) return;
      let nextNotes: string[] = [];
      setStories((prev) =>
        prev.map((item) => {
          if (item.id === id) {
            nextNotes = [trimmed, ...(item.notes ?? [])];
            return { ...item, notes: nextNotes };
          }
          return item;
        })
      );
      if (token) {
        void patchStoryApi(backendUrl, token, id, { notes: nextNotes }).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const addVrSession = useCallback(
    async (payload: Omit<ApiVrSession, "id" | "createdAt">) => {
      if (token) {
        try {
          const created = await createVrSessionApi(backendUrl, token, payload);
          setVrSessions((prev) => [created, ...prev]);
          return;
        } catch {
          // fallback
        }
      }
      setVrSessions((prev) => [
        { ...payload, id: `vr-${Date.now()}`, createdAt: new Date().toISOString() },
        ...prev,
      ]);
    },
    [backendUrl, token]
  );

  const addAtecEntry = useCallback(
    async (payload: Omit<ApiAtecEntry, "id" | "totalScore" | "createdAt">) => {
      if (token) {
        try {
          const created = await createAtecApi(backendUrl, token, payload);
          setAtecEntries((prev) => [created, ...prev]);
          return;
        } catch {
          // fallback
        }
      }
      const total =
        payload.speechScore + payload.sociabilityScore + payload.sensoryScore + payload.healthScore;
      setAtecEntries((prev) => [
        {
          ...payload,
          id: `atec-${Date.now()}`,
          totalScore: total,
          createdAt: new Date().toISOString().slice(0, 10),
        },
        ...prev,
      ]);
    },
    [backendUrl, token]
  );

  const addMessage = useCallback(
    async (childId: string, body: string) => {
      const trimmed = body.trim();
      if (!trimmed) return;
      if (token) {
        try {
          const created = await createMessageApi(backendUrl, token, { childId, body: trimmed });
          setMessages((prev) => [...prev, created]);
          return;
        } catch {
          // fallback
        }
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `msg-${Date.now()}`,
          childId,
          senderName: session?.name ?? "Parent",
          senderRole: session?.role ?? "parent",
          body: trimmed,
          createdAt: new Date().toISOString(),
        },
      ]);
    },
    [backendUrl, session, token]
  );

  const updateAccessibility = useCallback(
    (patch: Partial<AccessibilitySettings>) => {
      setAccessibility((prev) => ({ ...prev, ...patch }));
      if (token) {
        void patchAccessibilityApi(backendUrl, token, patch).catch(() => {});
      }
    },
    [backendUrl, token]
  );

  const value: AppState = {
    session,
    token,
    login: setSession,
    loginWithBackend,
    registerWithBackend,
    logout,
    consentAccepted,
    acceptConsent,
    exportMyData,
    deleteMyAccount,
    childrenList,
    addChild,
    activeChildId,
    setActiveChildId,
    accessibility,
    updateAccessibility,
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
    vrSessions,
    addVrSession,
    atecEntries,
    addAtecEntry,
    messages,
    addMessage,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
