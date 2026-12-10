import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Clock,
  Film,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Trash2,
} from "lucide-react";
import { Button, Card, Pill, SectionHeading } from "../../components/ui";
import { ACCENT_BG_50, ACCENT_TEXT_600 } from "../../lib/accent";
import { SCENARIO_ICON } from "../../lib/icons";
import { useApp, type StoryItem } from "../../lib/store";
import {
  getFaceSwapJob,
  getVideoStoryJob,
  listFaceSwapJobs,
  listVideoJobs,
} from "../../lib/storyApi";
import { getSimulatedSwapProgress } from "../../lib/faceSwapPresets";

const SKILL_AREAS = [
  "All",
  "Social situations",
  "Classroom routine",
  "Medical visits",
  "Transitions",
  "Community outings",
];

function statusLabel(story: StoryItem, now: number): { text: string; tone: string } | null {
  if (story.isSample) return { text: "Sample", tone: "bg-cream-200 text-ink-soft" };
  if (story.simulatedSwap && story.status !== "completed" && story.status !== "failed") {
    const prog = getSimulatedSwapProgress(story.simulatedSwap, now);
    if (!prog.isComplete) {
      return { text: `Generating · ${prog.percent}%`, tone: "bg-trust-50 text-trust-700" };
    }
  }
  switch (story.status) {
    case "pending":
      return { text: "Queued", tone: "bg-yellow-50 text-yellow-600" };
    case "processing":
      return { text: "Generating…", tone: "bg-trust-50 text-trust-700" };
    case "failed":
      return { text: "Failed", tone: "bg-coral-100 text-coral-700" };
    case "completed":
      return { text: "Ready", tone: "bg-sage-50 text-sage-600" };
    default:
      return null;
  }
}

export default function StoryLibrary() {
  const navigate = useNavigate();
  const {
    activeChildId,
    stories,
    backendUrl,
    addStory,
    deleteStory,
    toggleFavoriteStory,
  } = useApp();

  const [filter, setFilter] = useState("All");
  const [favOnly, setFavOnly] = useState(false);
  const [generatedOnly, setGeneratedOnly] = useState(false);

  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupKind, setLookupKind] = useState<"video" | "swap">("video");
  const [lookupId, setLookupId] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const hasActiveSimulatedSwap = stories.some(
    (s) => s.simulatedSwap && s.status !== "completed" && s.status !== "failed"
  );

  useEffect(() => {
    if (!hasActiveSimulatedSwap) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [hasActiveSimulatedSwap]);

  const filteredStories = useMemo(
    () =>
      stories.filter(
        (s) =>
          s.childId === activeChildId &&
          (filter === "All" || s.skillArea === filter) &&
          (!favOnly || s.favorite) &&
          (!generatedOnly || !s.isSample)
      ),
    [stories, activeChildId, filter, favOnly, generatedOnly]
  );

  async function syncFromBackend() {
    setSyncing(true);
    setSyncMessage(null);
    try {
      const [videos, swaps] = await Promise.all([
        listVideoJobs(backendUrl),
        listFaceSwapJobs(backendUrl),
      ]);

      if (videos === null && swaps === null) {
        setSyncMessage("This backend doesn't expose list endpoints yet — use 'Track job ID' to pull a specific job.");
        return;
      }

      let imported = 0;
      for (const v of videos ?? []) {
        addStory({
          id: `video-${v.job_id}`,
          backendJobId: v.job_id,
          jobKind: "video",
          status: v.status,
          model: v.model,
          prompt: v.prompt ?? undefined,
          externalTaskId: v.external_task_id ?? null,
          outputVideo: v.output_video ?? null,
          remoteVideoUrl: v.remote_video_url ?? null,
          errorMessage: v.error_message ?? null,
          templateId: "custom",
          childId: activeChildId,
          title: v.prompt
            ? v.prompt.length > 52
              ? `${v.prompt.slice(0, 52)}…`
              : v.prompt
            : `AI Social Story (${v.job_id.slice(0, 6)})`,
          skillArea: "Social situations",
          createdAt: v.created_at.slice(0, 10),
          favorite: false,
          accent: "coral",
          thumbnail: "birthday",
          isSample: false,
        });
        imported++;
      }

      for (const j of swaps ?? []) {
        const vidLabel = j.target_video?.split("/").pop()?.replace(/\.mp4$/i, "") ?? j.job_id.slice(0, 6);
        addStory({
          id: `swap-${j.job_id}`,
          backendJobId: j.job_id,
          jobKind: "swap",
          status: j.status,
          sourceImage: j.source_image ?? undefined,
          targetVideo: j.target_video ?? undefined,
          outputVideo: j.output_video ?? null,
          errorMessage: j.error_message ?? null,
          templateId: "custom",
          childId: activeChildId,
          title: `Personalized ${vidLabel}`,
          skillArea: "Social situations",
          createdAt: j.created_at.slice(0, 10),
          favorite: false,
          accent: "sage",
          thumbnail: "birthday",
          isSample: false,
        });
        imported++;
      }

      setSyncMessage(imported > 0 ? `Synced ${imported} backend job${imported === 1 ? "" : "s"}.` : "No backend jobs found yet.");
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : "Could not sync jobs from backend.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleLookupJob(e: React.FormEvent) {
    e.preventDefault();
    const cleanId = lookupId.trim();
    if (!cleanId) return;
    setLookupBusy(true);
    setLookupError(null);
    try {
      if (lookupKind === "video") {
        const data = await getVideoStoryJob(backendUrl, cleanId);
        const storyId = `video-${data.job_id}`;
        addStory({
          id: storyId,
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
          title: data.prompt
            ? data.prompt.length > 52
              ? `${data.prompt.slice(0, 52)}…`
              : data.prompt
            : `AI Social Story (${data.job_id.slice(0, 6)})`,
          skillArea: "Social situations",
          createdAt: data.created_at.slice(0, 10),
          favorite: false,
          accent: "coral",
          thumbnail: "birthday",
          isSample: false,
        });
        setLookupId("");
        setLookupOpen(false);
        navigate(
          data.status === "completed"
            ? `/stories/${encodeURIComponent(storyId)}`
            : `/stories/generate/${encodeURIComponent(storyId)}`
        );
      } else {
        const data = await getFaceSwapJob(backendUrl, cleanId);
        const storyId = `swap-${data.job_id}`;
        addStory({
          id: storyId,
          backendJobId: data.job_id,
          jobKind: "swap",
          status: data.status,
          sourceImage: data.source_image ?? undefined,
          targetVideo: data.target_video ?? undefined,
          outputVideo: data.output_video ?? null,
          errorMessage: data.error_message ?? null,
          templateId: "custom",
          childId: activeChildId,
          title: `Face-Swap Story (${data.job_id.slice(0, 6)})`,
          skillArea: "Social situations",
          createdAt: data.created_at.slice(0, 10),
          favorite: false,
          accent: "sage",
          thumbnail: "birthday",
          isSample: false,
        });
        setLookupId("");
        setLookupOpen(false);
        navigate(
          data.status === "completed"
            ? `/stories/${encodeURIComponent(storyId)}`
            : `/stories/generate/${encodeURIComponent(storyId)}`
        );
      }
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : "Could not find that job ID on the backend.");
    } finally {
      setLookupBusy(false);
    }
  }

  return (
    <div data-accent="sage">
      <div className="flex items-start justify-between flex-wrap gap-4 mb-4">
        <SectionHeading title="Story Library" subtitle="Watch, track, and remix personalized social stories." />
        <div className="flex items-center gap-2 flex-wrap">
          <Button variant="secondary" onClick={syncFromBackend} disabled={syncing}>
            {syncing ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            Sync backend
          </Button>
          <Button variant="outline" onClick={() => setLookupOpen((v) => !v)}>
            <Search size={16} /> Track job ID
          </Button>
          <Link to="/stories/create">
            <Button>
              <Plus size={18} /> New story
            </Button>
          </Link>
        </div>
      </div>

      {syncMessage && (
        <p className="text-sm text-ink-soft bg-paper border border-border rounded-xl px-4 py-2.5 mb-5">
          {syncMessage}
        </p>
      )}

      {lookupOpen && (
        <Card className="mb-6 border-sage-100">
          <h2 className="text-base font-semibold text-ink m-0 mb-1">Track an existing backend job</h2>
          <p className="text-xs text-ink-soft m-0 mb-3">
            Paste a Job ID from `POST /videos` or `POST /jobs` to watch progress or play the result here.
          </p>
          <form onSubmit={handleLookupJob} className="flex flex-col sm:flex-row gap-2">
            <select
              value={lookupKind}
              onChange={(e) => setLookupKind(e.target.value as "video" | "swap")}
              aria-label="Job type"
              className="rounded-xl border border-border bg-cream/50 px-3 min-h-[44px] text-sm text-ink outline-none focus:border-sage-500"
            >
              <option value="video">AI Video (/videos)</option>
              <option value="swap">Face Swap (/jobs)</option>
            </select>
            <input
              type="text"
              value={lookupId}
              onChange={(e) => setLookupId(e.target.value)}
              placeholder="Paste job UUID…"
              className="flex-1 rounded-xl border border-border bg-cream/50 px-3.5 min-h-[44px] text-sm font-mono text-ink outline-none focus:border-sage-500 focus:bg-paper"
            />
            <Button type="submit" disabled={lookupBusy || !lookupId.trim()}>
              {lookupBusy ? <Loader2 size={16} className="animate-spin" /> : "Load job"}
            </Button>
          </form>
          {lookupError && (
            <p className="text-coral-700 text-xs mt-2 mb-0 flex items-center gap-1.5">
              <AlertCircle size={14} /> {lookupError}
            </p>
          )}
        </Card>
      )}

      <div className="flex flex-wrap gap-2 mb-6">
        {SKILL_AREAS.map((a) => (
          <button
            key={a}
            type="button"
            onClick={() => setFilter(a)}
            className={`min-h-[44px] px-4 rounded-pill text-sm font-medium border-2 ${
              filter === a ? "border-sage-500 bg-sage-50 text-sage-700" : "border-border text-ink-soft"
            }`}
          >
            {a}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setGeneratedOnly((v) => !v)}
          className={`min-h-[44px] px-4 rounded-pill text-sm font-medium border-2 flex items-center gap-1.5 ${
            generatedOnly ? "border-coral-500 bg-coral-50 text-coral-700" : "border-border text-ink-soft"
          }`}
        >
          <Sparkles size={14} /> Generated only
        </button>
        <button
          type="button"
          onClick={() => setFavOnly((v) => !v)}
          className={`min-h-[44px] px-4 rounded-pill text-sm font-medium border-2 flex items-center gap-1.5 ${
            favOnly ? "border-yellow-500 bg-yellow-50 text-yellow-700" : "border-border text-ink-soft"
          }`}
        >
          <Star size={14} className={favOnly ? "fill-yellow-500" : ""} /> Favorites
        </button>
      </div>

      {filteredStories.length === 0 ? (
        <Card className="text-center py-12">
          <Sparkles size={32} className="text-ink-faint mx-auto mb-3" />
          <p className="text-ink-soft mb-4">No stories match this filter yet.</p>
          <Link to="/stories/create">
            <Button>Create a story</Button>
          </Link>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredStories.map((s) => {
            const Icon = SCENARIO_ICON[s.thumbnail] ?? Sparkles;
            const badge = statusLabel(s, now);
            const isInFlight = s.status === "pending" || s.status === "processing";
            const targetHref =
              isInFlight || s.status === "failed"
                ? `/stories/generate/${encodeURIComponent(s.id)}`
                : `/stories/${encodeURIComponent(s.id)}`;

            return (
              <Card key={s.id} className="flex flex-col">
                <Link
                  to={targetHref}
                  className={`h-28 rounded-xl ${ACCENT_BG_50[s.accent]} flex items-center justify-center mb-3 relative`}
                >
                  {s.jobKind === "swap" ? (
                    <Film size={34} className={ACCENT_TEXT_600[s.accent]} />
                  ) : (
                    <Icon size={34} className={ACCENT_TEXT_600[s.accent]} />
                  )}
                  {badge && (
                    <span className={`absolute top-2.5 right-2.5 rounded-pill px-2.5 py-0.5 text-[11px] font-semibold ${badge.tone}`}>
                      {badge.text}
                    </span>
                  )}
                  {!s.isSample && (
                    <span className="absolute bottom-2.5 left-2.5 rounded-pill bg-paper/90 px-2.5 py-0.5 text-[11px] font-medium text-ink-soft">
                      {s.jobKind === "swap" ? "Face Swap" : "AI Video"}
                    </span>
                  )}
                </Link>

                <div className="flex items-start justify-between gap-2 mb-1.5">
                  <h3 className="font-semibold text-ink m-0 text-[16px] leading-snug">{s.title}</h3>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFavoriteStory(s.id)}
                      aria-label={s.favorite ? "Remove from favorites" : "Add to favorites"}
                      className="p-1 rounded-lg hover:bg-cream-100"
                    >
                      <Star
                        size={16}
                        className={s.favorite ? "text-yellow-500 fill-yellow-500" : "text-ink-faint"}
                      />
                    </button>
                    {!s.isSample && (
                      <button
                        type="button"
                        onClick={() => deleteStory(s.id)}
                        aria-label="Remove story from library"
                        className="p-1 rounded-lg text-ink-faint hover:text-coral-600 hover:bg-coral-50"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <Pill tone="neutral">{s.skillArea}</Pill>
                </div>

                <p className="text-ink-faint text-xs mt-2 mb-3 flex items-center gap-1.5">
                  <Clock size={12} /> Created {s.createdAt}
                  {s.duration ? ` · ${s.duration}s` : ""}
                </p>

                <div className="mt-auto flex gap-2">
                  {isInFlight ? (
                    <Link to={`/stories/generate/${encodeURIComponent(s.id)}`} className="flex-1">
                      <Button variant="secondary" className="w-full">
                        View progress
                      </Button>
                    </Link>
                  ) : s.status === "failed" ? (
                    <Link to={`/stories/generate/${encodeURIComponent(s.id)}`} className="flex-1">
                      <Button variant="outline" className="w-full">
                        View error
                      </Button>
                    </Link>
                  ) : (
                    <>
                      <Link to={`/stories/${encodeURIComponent(s.id)}`} className="flex-1">
                        <Button variant="secondary" className="w-full">
                          Watch
                        </Button>
                      </Link>
                      <Link to={`/stories/${encodeURIComponent(s.id)}/remix`} className="flex-1">
                        <Button variant="outline" className="w-full">
                          Remix
                        </Button>
                      </Link>
                    </>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
