import type { JobStatus } from "./storyApi";

export const SIMULATED_SWAP_DURATION_MS = 5 * 60 * 1000; // 5 minutes

export interface FaceSwapPreset {
  id: "bday" | "cc";
  title: string;
  filename: string;
  targetVideo: string;
  previewPath: string;
  resultOutputPath: string;
  resultFilename: string;
  duration: number;
  totalFrames: number;
  skillArea: string;
  scenario: string;
  accent: "coral" | "sage";
  description: string;
}

export const FACE_SWAP_PRESETS: readonly FaceSwapPreset[] = [
  {
    id: "bday",
    title: "Birthday Party",
    filename: "bday.mp4",
    targetVideo: "data/bday.mp4",
    previewPath: "/data/bday.mp4",
    resultOutputPath: "/outputs/results.mp4",
    resultFilename: "results.mp4",
    duration: 8,
    totalFrames: 240,
    skillArea: "Social situations",
    scenario: "birthday",
    accent: "coral",
    description:
      "Warm birthday celebration with balloons, clapping, and smiling friends.",
  },
  {
    id: "cc",
    title: "Family Mall Outing",
    filename: "cc.mp4",
    targetVideo: "data/cc.mp4",
    previewPath: "/data/cc.mp4",
    resultOutputPath: "/outputs/swapped_cc.mp4",
    resultFilename: "swapped_cc.mp4",
    duration: 10,
    totalFrames: 300,
    skillArea: "Community outings",
    scenario: "grocery",
    accent: "sage",
    description:
      "Walking calmly alongside parents through a brightly lit shopping mall.",
  },
] as const;

export interface SimulatedSwapMeta {
  presetId: FaceSwapPreset["id"];
  startedAt: number;
  durationMs: number;
  resultOutputVideo: string;
  sourcePreviewPath: string;
  totalFrames: number;
}

export function findFaceSwapPreset(value?: string | null): FaceSwapPreset | undefined {
  if (!value) return undefined;
  const normalized = value.trim().toLowerCase();
  return FACE_SWAP_PRESETS.find(
    (p) =>
      p.id === normalized ||
      p.filename.toLowerCase() === normalized ||
      p.targetVideo.toLowerCase() === normalized ||
      p.previewPath.toLowerCase() === normalized ||
      normalized.endsWith(`/${p.filename.toLowerCase()}`)
  );
}

export interface SimulatedSwapProgress {
  elapsedMs: number;
  elapsedSec: number;
  remainingSec: number;
  progress: number; // 0..1
  percent: number; // 0..100
  isComplete: boolean;
  status: JobStatus;
  stepIndex: number; // 0..4
  currentFrame: number;
  totalFrames: number;
}

export function getSimulatedSwapProgress(
  sim: SimulatedSwapMeta,
  now: number = Date.now()
): SimulatedSwapProgress {
  const durationMs = Math.max(1000, sim.durationMs);
  const rawElapsed = Math.max(0, now - sim.startedAt);
  const elapsedMs = Math.min(rawElapsed, durationMs);
  const remainingMs = Math.max(0, durationMs - rawElapsed);
  const progress = Math.min(1, elapsedMs / durationMs);
  const isComplete = rawElapsed >= durationMs;
  const percent = isComplete ? 100 : Math.min(99, Math.floor(progress * 100));

  let status: JobStatus;
  let stepIndex: number;
  if (isComplete) {
    status = "completed";
    stepIndex = 4;
  } else if (progress < 0.05) {
    status = "pending";
    stepIndex = 0;
  } else if (progress < 0.25) {
    status = "processing";
    stepIndex = 1;
  } else if (progress < 0.75) {
    status = "processing";
    stepIndex = 2;
  } else {
    status = "processing";
    stepIndex = 3;
  }

  const totalFrames = sim.totalFrames || 240;
  // Frames start processing after initial queue/prep (~15% into the job)
  const frameRatio = isComplete
    ? 1
    : progress <= 0.15
      ? 0
      : Math.min(0.99, (progress - 0.15) / 0.8);
  const currentFrame = Math.min(totalFrames, Math.floor(frameRatio * totalFrames));

  return {
    elapsedMs,
    elapsedSec: Math.floor(elapsedMs / 1000),
    remainingSec: Math.ceil(remainingMs / 1000),
    progress,
    percent,
    isComplete,
    status,
    stepIndex,
    currentFrame,
    totalFrames,
  };
}
