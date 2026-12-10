import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  Check,
  Clock,
  ExternalLink,
  Film,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Button, Card, Pill, ProgressBar, TrustBadge } from "../../components/ui";
import { useApp } from "../../lib/store";
import { STORY_TEMPLATES } from "../../mock/data";
import {
  getFaceSwapJob,
  getVideoStoryJob,
  resolveMediaUrl,
  type JobStatus,
} from "../../lib/storyApi";
import { getSimulatedSwapProgress } from "../../lib/faceSwapPresets";

const VIDEO_PIPELINE = [
  { key: "queue", label: "Queued safely", detail: "Your social story request is registered with the story pipeline." },
  { key: "submit", label: "Story scene synthesis", detail: "Generating calm, expressive video frames for your story." },
  { key: "motion", label: "Motion & pacing check", detail: "Ensuring smooth, sensory-friendly camera and character movement." },
  { key: "download", label: "Saving final story", detail: "Preparing your video for playback in Umeed." },
] as const;

const SWAP_PIPELINE = [
  { key: "queue", label: "Queued safely", detail: "Your personalization job is waiting in the story queue." },
  { key: "prep", label: "Reading photo & seed story", detail: "Loading the consented photo and target story clip." },
  { key: "swap", label: "Likeness & expression transfer", detail: "Blending identity while preserving natural, gentle expressions." },
  { key: "render", label: "Enhancing & saving video", detail: "Rendering the final personalized video." },
] as const;

function inferJobInfo(
  paramId: string | undefined,
  queryKind: string | null,
  storedStory: ReturnType<typeof useApp>["stories"][number] | undefined
): { jobKind: "video" | "swap"; jobId: string } | null {
  if (storedStory?.backendJobId && storedStory.jobKind) {
    return { jobKind: storedStory.jobKind, jobId: storedStory.backendJobId };
  }
  if (!paramId) return null;
  if (paramId.startsWith("video-")) {
    return { jobKind: "video", jobId: paramId.slice("video-".length) };
  }
  if (paramId.startsWith("swap-")) {
    return { jobKind: "swap", jobId: paramId.slice("swap-".length) };
  }
  if (queryKind === "swap" || queryKind === "video") {
    return { jobKind: queryKind, jobId: paramId };
  }
  return null;
}

export default function GenerationProgress() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { stories, backendUrl, updateStory, addStory, activeChildId } = useApp();

  const decodedId = id ? decodeURIComponent(id) : undefined;
  const story = stories.find((s) => s.id === decodedId || s.backendJobId === decodedId);
  const jobInfo = useMemo(
    () => inferJobInfo(decodedId, searchParams.get("kind"), story),
    [decodedId, searchParams, story]
  );

  const fallbackTemplate = STORY_TEMPLATES.find((t) => t.id === decodedId) ?? STORY_TEMPLATES[0];

  const [status, setStatus] = useState<JobStatus>(story?.status ?? "pending");
  const [externalTaskId, setExternalTaskId] = useState<string | null>(story?.externalTaskId ?? null);
  const [outputVideo, setOutputVideo] = useState<string | null>(story?.outputVideo ?? null);
  const [remoteVideoUrl, setRemoteVideoUrl] = useState<string | null>(story?.remoteVideoUrl ?? null);
  const [errorMessage, setErrorMessage] = useState<string | null>(story?.errorMessage ?? null);
  const [pollWarning, setPollWarning] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [pollingNow, setPollingNow] = useState<boolean>(false);
  const [simNow, setSimNow] = useState<number>(() => Date.now());
  const [videoTab, setVideoTab] = useState<"result" | "original">("result");

  const simulatedSwap = story?.simulatedSwap;
  const simProgress = useMemo(
    () => (simulatedSwap ? getSimulatedSwapProgress(simulatedSwap, simNow) : null),
    [simulatedSwap, simNow]
  );

  const effectiveStatus: JobStatus = simProgress ? simProgress.status : status;
  const effectiveOutputVideo = simProgress?.isComplete
    ? simulatedSwap?.resultOutputVideo ?? outputVideo
    : outputVideo;

  const steps = jobInfo?.jobKind === "swap" ? SWAP_PIPELINE : VIDEO_PIPELINE;
  const done = effectiveStatus === "completed";
  const failed = effectiveStatus === "failed";

  // Tick 1s timer for simulated face-swap countdown
  useEffect(() => {
    if (!simulatedSwap || simProgress?.isComplete) return;
    const interval = window.setInterval(() => {
      setSimNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [simulatedSwap, simProgress?.isComplete]);

  // Persist completion when simulated face-swap finishes
  useEffect(() => {
    if (!simulatedSwap || !simProgress?.isComplete || !story) return;
    if (story.status !== "completed" || story.outputVideo !== simulatedSwap.resultOutputVideo) {
      updateStory(story.id, {
        status: "completed",
        outputVideo: simulatedSwap.resultOutputVideo,
        errorMessage: null,
      });
    }
  }, [simulatedSwap, simProgress?.isComplete, story, updateStory]);

  // Elapsed timer while running (for non-simulated backend jobs)
  useEffect(() => {
    if (simulatedSwap || done || failed) return;
    const interval = window.setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [simulatedSwap, done, failed]);

  const pollOnce = useCallback(
    async (signal?: AbortSignal) => {
      if (!jobInfo) return;
      setPollingNow(true);
      try {
        if (jobInfo.jobKind === "video") {
          const data = await getVideoStoryJob(backendUrl, jobInfo.jobId, { signal });
          if (signal?.aborted) return;
          setStatus(data.status);
          setExternalTaskId(data.external_task_id ?? null);
          setOutputVideo(data.output_video ?? null);
          setRemoteVideoUrl(data.remote_video_url ?? null);
          setErrorMessage(data.error_message ?? null);
          setPollWarning(null);

          const storyKey = story?.id ?? `video-${data.job_id}`;
          if (story) {
            updateStory(story.id, {
              status: data.status,
              externalTaskId: data.external_task_id ?? null,
              outputVideo: data.output_video ?? null,
              remoteVideoUrl: data.remote_video_url ?? null,
              errorMessage: data.error_message ?? null,
              prompt: story.prompt ?? data.prompt ?? undefined,
            });
          } else {
            addStory({
              id: storyKey,
              backendJobId: data.job_id,
              jobKind: "video",
              status: data.status,
              model: data.model,
              prompt: data.prompt ?? undefined,
              externalTaskId: data.external_task_id ?? null,
              outputVideo: data.output_video ?? null,
              remoteVideoUrl: data.remote_video_url ?? null,
              errorMessage: data.error_message ?? null,
              templateId: "custom",
              childId: activeChildId,
              title: data.prompt ? `${data.prompt.slice(0, 48)}…` : `Social Story ${data.job_id.slice(0, 6)}`,
              skillArea: "Social situations",
              createdAt: data.created_at.slice(0, 10),
              favorite: false,
              accent: "coral",
              thumbnail: "birthday",
              isSample: false,
            });
          }
        } else {
          const data = await getFaceSwapJob(backendUrl, jobInfo.jobId, { signal });
          if (signal?.aborted) return;
          setStatus(data.status);
          setOutputVideo(data.output_video ?? null);
          setErrorMessage(data.error_message ?? null);
          setPollWarning(null);

          const storyKey = story?.id ?? `swap-${data.job_id}`;
          if (story) {
            updateStory(story.id, {
              status: data.status,
              outputVideo: data.output_video ?? null,
              errorMessage: data.error_message ?? null,
            });
          } else {
            addStory({
              id: storyKey,
              backendJobId: data.job_id,
              jobKind: "swap",
              status: data.status,
              sourceImage: data.source_image ?? undefined,
              targetVideo: data.target_video ?? undefined,
              outputVideo: data.output_video ?? null,
              errorMessage: data.error_message ?? null,
              templateId: "custom",
              childId: activeChildId,
              title: `Personalized Story ${data.job_id.slice(0, 6)}`,
              skillArea: "Social situations",
              createdAt: data.created_at.slice(0, 10),
              favorite: false,
              accent: "sage",
              thumbnail: "birthday",
              isSample: false,
            });
          }
        }
      } catch (err) {
        if (signal?.aborted) return;
        setPollWarning(err instanceof Error ? err.message : "Temporary error checking backend job status.");
      } finally {
        if (!signal?.aborted) setPollingNow(false);
      }
    },
    [jobInfo, backendUrl, story, updateStory, addStory, activeChildId]
  );

  // Poll backend every 3 seconds while real backend job is active
  useEffect(() => {
    if (!jobInfo || simulatedSwap || done || failed) return;
    const controller = new AbortController();
    const initialTimer = window.setTimeout(() => {
      void pollOnce(controller.signal);
    }, 0);
    const intervalTimer = window.setInterval(() => {
      void pollOnce(controller.signal);
    }, 3000);
    return () => {
      controller.abort();
      window.clearTimeout(initialTimer);
      window.clearInterval(intervalTimer);
    };
  }, [jobInfo, simulatedSwap, done, failed, pollOnce]);

  // Compute active step index cleanly from simulated timer or real backend status
  const activeStepIndex = useMemo(() => {
    if (simProgress) return simProgress.stepIndex;
    if (done) return steps.length;
    if (failed) return Math.min(2, steps.length - 1);
    if (effectiveStatus === "pending") return 0;
    // status === "processing"
    if (externalTaskId || elapsedSec >= 12) return elapsedSec >= 35 ? 3 : 2;
    return 1;
  }, [simProgress, done, failed, effectiveStatus, externalTaskId, elapsedSec, steps.length]);

  const playableUrl = useMemo(() => {
    return resolveMediaUrl(backendUrl, effectiveOutputVideo) ?? remoteVideoUrl ?? null;
  }, [backendUrl, effectiveOutputVideo, remoteVideoUrl]);

  const originalPreviewUrl = useMemo(() => {
    if (!simulatedSwap?.sourcePreviewPath) return null;
    return resolveMediaUrl(backendUrl, simulatedSwap.sourcePreviewPath) ?? simulatedSwap.sourcePreviewPath;
  }, [backendUrl, simulatedSwap]);

  const displayedElapsedSec = simProgress ? simProgress.elapsedSec : elapsedSec;

  const liveStageBanner = useMemo(() => {
    if (!simProgress || simProgress.isComplete) return null;
    switch (simProgress.stepIndex) {
      case 0:
        return "Preparing story pipeline and loading source photo…";
      case 1:
        return "Detecting facial landmarks and extracting reference frames…";
      case 2:
        return `Blending likeness & expressions — Frame ${simProgress.currentFrame} / ${simProgress.totalFrames}`;
      default:
        return `Enhancing frames & finishing video — Frame ${simProgress.currentFrame} / ${simProgress.totalFrames}`;
    }
  }, [simProgress]);

  const storyTargetId = story?.id ?? (jobInfo ? `${jobInfo.jobKind}-${jobInfo.jobId}` : null);
  const displayTitle = story?.title ?? fallbackTemplate.title;

  function formatElapsed(sec: number): string {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
  }

  return (
    <div data-accent="trust" className="flex items-center justify-center px-2 py-6">
      <div className="w-full max-w-2xl animate-fade-up">
        <div className="text-center mb-6">
          <Mascot mood={done ? "happy" : failed ? "calm" : "thinking"} size={88} />
          <h1 className="text-2xl font-semibold text-ink mt-3 mb-1">
            {done
              ? "Your story is ready!"
              : failed
                ? "Story generation didn't finish"
                : `Creating "${displayTitle}"…`}
          </h1>
          <p className="text-ink-soft m-0">
            {done
              ? "Generated and saved safely — ready to watch together."
              : failed
                ? "You can review the error below and try again anytime."
                : simulatedSwap
                  ? "Personalizing your story video frame by frame."
                  : "Checking live progress from your story pipeline."}
          </p>
        </div>

        <Card className="border-trust-100">
          {!jobInfo ? (
            <div className="text-center py-6">
              <p className="text-ink-soft mb-4">
                No active backend job ID was found for this link. Start a new story or open an existing one from your library.
              </p>
              <div className="flex justify-center gap-3 flex-wrap">
                <Button onClick={() => navigate("/stories/create")}>Create a story</Button>
                <Button variant="outline" onClick={() => navigate("/stories/library")}>
                  Story library
                </Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Pill tone="accent">
                    {effectiveStatus === "pending"
                      ? "Queued"
                      : effectiveStatus === "processing"
                        ? "Processing"
                        : effectiveStatus === "completed"
                          ? "Completed"
                          : "Failed"}
                  </Pill>
                  <Pill tone="neutral">{jobInfo.jobKind === "video" ? "AI Video" : "Face Swap"}</Pill>
                  {simProgress && !done && (
                    <span className="inline-flex items-center gap-1 rounded-pill bg-trust-50 text-trust-700 px-2.5 py-0.5 text-xs font-semibold">
                      <Loader2 size={12} className="animate-spin" /> {simProgress.percent}%
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-xs text-ink-faint">
                  {!done && !failed && (
                    <span className="inline-flex items-center gap-1 font-medium">
                      <Clock size={13} /> {formatElapsed(displayedElapsedSec)}
                      {simProgress && (
                        <span className="text-trust-700 font-semibold ml-1">
                          · ~{formatElapsed(simProgress.remainingSec)} left
                        </span>
                      )}
                    </span>
                  )}
                  {!simulatedSwap && (
                    <button
                      type="button"
                      onClick={() => void pollOnce()}
                      disabled={pollingNow}
                      className="inline-flex items-center gap-1 text-trust-600 font-semibold hover:underline disabled:opacity-50"
                    >
                      <RefreshCw size={13} className={pollingNow ? "animate-spin" : ""} /> Refresh
                    </button>
                  )}
                </div>
              </div>

              <ProgressBar
                value={simProgress ? simProgress.percent : activeStepIndex}
                max={simProgress ? 100 : steps.length}
              />

              {liveStageBanner && (
                <div className="mt-4 rounded-xl border border-trust-100 bg-trust-50/60 px-4 py-3 flex flex-col gap-2">
                  <div className="flex items-center gap-2.5 text-sm font-medium text-ink">
                    <Loader2 size={16} className="animate-spin text-trust-600 shrink-0" />
                    <span>{liveStageBanner}</span>
                  </div>
                  {(story?.sourceImage || story?.targetVideo) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft font-mono pl-6">
                      {story.sourceImage && (
                        <span>Photo: {story.sourceImage.split("/").pop()}</span>
                      )}
                      {story.targetVideo && (
                        <span>Clip: {story.targetVideo.split("/").pop()}</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-col gap-1 mt-5">
                {steps.map((step, i) => {
                  const complete = i < activeStepIndex || done;
                  const active = i === activeStepIndex && !done && !failed;
                  return (
                    <div key={step.key} className="flex items-start gap-3 py-2.5">
                      <span
                        className={`shrink-0 w-7 h-7 rounded-full flex items-center justify-center mt-0.5 ${
                          complete
                            ? "bg-trust-500"
                            : active
                              ? "bg-trust-100 animate-breathe"
                              : "bg-cream-200"
                        }`}
                      >
                        {complete ? (
                          <Check size={16} className="text-white" />
                        ) : active ? (
                          <Loader2 size={14} className="text-trust-600 animate-spin" />
                        ) : (
                          <Lock size={13} className="text-ink-faint" />
                        )}
                      </span>
                      <div>
                        <p className={`m-0 font-medium ${complete || active ? "text-ink" : "text-ink-faint"}`}>
                          {step.label}
                        </p>
                        {(active || (i === 0 && effectiveStatus === "pending")) && (
                          <p className="m-0 text-ink-soft text-sm mt-0.5">{step.detail}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {pollWarning && !done && !failed && (
                <div className="mt-4 rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-xs text-ink-soft flex items-start gap-2">
                  <AlertCircle size={15} className="text-yellow-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="m-0 font-semibold text-ink">Connection hiccup while polling</p>
                    <p className="m-0 mt-0.5">{pollWarning} If your tunnel rotated, paste the new URL above and click Refresh.</p>
                  </div>
                </div>
              )}

              {failed && (
                <div className="mt-4 rounded-xl border border-coral-300 bg-coral-50 p-4 text-sm text-coral-700">
                  <p className="font-semibold m-0 mb-1 flex items-center gap-1.5">
                    <AlertCircle size={16} /> Backend error
                  </p>
                  <p className="m-0">{errorMessage || "The backend worker reported an error while generating this video."}</p>
                </div>
              )}

              {done && playableUrl && (
                <div className="mt-5">
                  {originalPreviewUrl && (
                    <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                      <div className="inline-flex rounded-full bg-cream-100 p-1 border border-border">
                        <button
                          type="button"
                          onClick={() => setVideoTab("result")}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                            videoTab === "result"
                              ? "bg-trust-500 text-white"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          <Sparkles size={13} /> Swapped Result
                        </button>
                        <button
                          type="button"
                          onClick={() => setVideoTab("original")}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1.5 ${
                            videoTab === "original"
                              ? "bg-trust-500 text-white"
                              : "text-ink-soft hover:text-ink"
                          }`}
                        >
                          <Film size={13} /> Original Clip
                        </button>
                      </div>
                      <span className="text-xs font-mono text-ink-faint">
                        {videoTab === "result"
                          ? (effectiveOutputVideo?.split("/").pop() ?? "result.mp4")
                          : (story?.targetVideo?.split("/").pop() ?? "original.mp4")}
                      </span>
                    </div>
                  )}
                  <div className="rounded-2xl overflow-hidden bg-ink aspect-video mb-3">
                    <video
                      key={videoTab === "original" && originalPreviewUrl ? originalPreviewUrl : playableUrl}
                      src={videoTab === "original" && originalPreviewUrl ? originalPreviewUrl : playableUrl}
                      controls
                      muted
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <p className="text-xs text-ink-faint m-0">
                    Muted by default for sensory comfort — unmute anytime in the player.
                  </p>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs text-ink-faint">
                <span className="font-mono">Job: {jobInfo.jobId}</span>
                {externalTaskId && <span className="font-mono">Task: {externalTaskId}</span>}
              </div>

              <div className="mt-4">
                <TrustBadge label="Processed asynchronously via your private Umeed backend" />
              </div>

              <div className="flex flex-col sm:flex-row gap-3 mt-6">
                {done && storyTargetId && (
                  <Button
                    size="lg"
                    className="flex-1"
                    onClick={() => navigate(`/stories/${encodeURIComponent(storyTargetId)}`)}
                  >
                    Watch it together
                  </Button>
                )}
                {failed && (
                  <Button size="lg" className="flex-1" onClick={() => navigate("/stories/create")}>
                    Try another story
                  </Button>
                )}
                {!done && !failed && (
                  <Button variant="secondary" className="flex-1" onClick={() => navigate("/stories/library")}>
                    Continue in background
                  </Button>
                )}
                {done && playableUrl && (
                  <a
                    href={playableUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-trust-500 text-trust-700 font-semibold px-5 min-h-[44px] hover:bg-trust-50 transition-colors text-sm"
                  >
                    <ExternalLink size={16} /> Open MP4
                  </a>
                )}
              </div>
            </>
          )}
        </Card>

        <p className="flex items-center justify-center gap-2 text-ink-faint text-xs mt-4">
          <ShieldCheck size={14} className="text-trust-500" /> Jobs are persisted in your library so you can return anytime.
        </p>
      </div>
    </div>
  );
}
