import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Download,
  Film,
  Pause,
  Play,
  Shuffle,
  Star,
} from "lucide-react";
import { Mascot } from "../../components/Mascot";
import {
  Button,
  Card,
  EmojiReactionPicker,
  MascotBubble,
  Pill,
  REACTIONS,
  type ReactionKey,
} from "../../components/ui";
import { useApp } from "../../lib/store";
import { resolveMediaUrl } from "../../lib/storyApi";

export default function VideoPlayer() {
  const { id } = useParams();
  const navigate = useNavigate();
  const {
    stories,
    backendUrl,
    toggleFavoriteStory,
    setStoryReaction,
    addStoryNote,
  } = useApp();

  const decodedId = id ? decodeURIComponent(id) : undefined;
  const matchedStory = decodedId ? stories.find((s) => s.id === decodedId) : stories[0];
  const story = matchedStory ?? stories[0];

  const [samplePlaying, setSamplePlaying] = useState(false);
  const [useRemoteFallback, setUseRemoteFallback] = useState(false);
  const [videoLoadError, setVideoLoadError] = useState(false);
  const [note, setNote] = useState("");
  const [savedBanner, setSavedBanner] = useState(false);

  const localOutputUrl = useMemo(
    () => resolveMediaUrl(backendUrl, story.outputVideo),
    [backendUrl, story.outputVideo]
  );

  const activeVideoUrl = useMemo(() => {
    if (useRemoteFallback && story.remoteVideoUrl) return story.remoteVideoUrl;
    return localOutputUrl ?? story.remoteVideoUrl ?? null;
  }, [localOutputUrl, story.remoteVideoUrl, useRemoteFallback]);

  const relativeOutputPath = story.outputVideo?.replace(/^\/+/, "");
  const reaction = story.reaction as ReactionKey | undefined;

  function handleVideoError() {
    if (!useRemoteFallback && story.remoteVideoUrl && activeVideoUrl !== story.remoteVideoUrl) {
      setUseRemoteFallback(true);
      setVideoLoadError(false);
      return;
    }
    setVideoLoadError(true);
  }

  function handleSaveNote() {
    if (!note.trim()) return;
    addStoryNote(story.id, note);
    setNote("");
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 3000);
  }

  if (decodedId && !matchedStory) {
    return (
      <div data-accent="sage" className="px-4 py-10 max-w-xl mx-auto text-center">
        <Card>
          <AlertCircle size={32} className="mx-auto mb-2 text-coral-600" />
          <h1 className="text-xl font-semibold text-ink m-0 mb-2">Story not found</h1>
          <p className="text-ink-soft text-sm mb-5">
            This story may have been deleted or belongs to a different profile.
          </p>
          <Link to="/stories/library">
            <Button>Back to Story Library</Button>
          </Link>
        </Card>
      </div>
    );
  }

  return (
    <div data-accent="sage" className="px-2 py-4 sm:px-4 sm:py-6">
      <div className="max-w-2xl mx-auto">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-ink-soft text-sm font-medium mb-4 min-h-[44px]"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="rounded-card overflow-hidden bg-ink relative aspect-video flex items-center justify-center mb-4">
          {activeVideoUrl && !videoLoadError ? (
            <video
              key={activeVideoUrl}
              src={activeVideoUrl}
              controls
              muted
              playsInline
              onError={handleVideoError}
              className="w-full h-full object-contain bg-ink"
            />
          ) : videoLoadError ? (
            <div className="text-center px-6 py-8 text-white/90 max-w-md">
              <AlertCircle size={32} className="mx-auto mb-2 text-coral-300" />
              <p className="font-semibold m-0 mb-1">Could not load video from backend</p>
              <p className="text-xs text-white/75 m-0 mb-4">
                If your tunnel URL changed, paste the new URL above and click Test — playback will reconnect automatically.
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setVideoLoadError(false);
                  setUseRemoteFallback(false);
                }}
              >
                Retry playback
              </Button>
            </div>
          ) : !story.isSample && story.status === "failed" ? (
            <div className="text-center px-6 py-8 text-white/90 max-w-md">
              <AlertCircle size={32} className="mx-auto mb-2 text-coral-300" />
              <p className="font-semibold m-0 mb-1">Video generation failed</p>
              <p className="text-xs text-white/75 m-0 mb-4">
                {story.errorMessage || "This story did not finish generating a playable video."}
              </p>
              <Link to="/stories/create">
                <Button variant="secondary">Try another story</Button>
              </Link>
            </div>
          ) : !story.isSample && !activeVideoUrl ? (
            <div className="text-center px-6 py-8 text-white/90 max-w-md">
              <Film size={32} className="mx-auto mb-2 text-sage-300" />
              <p className="font-semibold m-0 mb-1">Story is still processing</p>
              <p className="text-xs text-white/75 m-0 mb-4">
                Check generation progress to play this video once ready.
              </p>
              <Link to={`/stories/generate/${encodeURIComponent(story.id)}`}>
                <Button variant="secondary">View progress</Button>
              </Link>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setSamplePlaying((p) => !p)}
                aria-label={samplePlaying ? "Pause" : "Play"}
                className="w-16 h-16 rounded-full bg-white/90 flex items-center justify-center hover:bg-white transition-colors"
              >
                {samplePlaying ? (
                  <Pause size={28} className="text-ink" />
                ) : !story.isSample && story.status === "failed" ? (
            <div className="text-center px-6 py-8 text-white/90 max-w-md">
              <AlertCircle size={32} className="mx-auto mb-2 text-coral-300" />
              <p className="font-semibold m-0 mb-1">Video generation failed</p>
              <p className="text-xs text-white/75 m-0 mb-4">
                {story.errorMessage || "This story did not finish generating a playable video."}
              </p>
              <Link to="/stories/create">
                <Button variant="secondary">Try another story</Button>
              </Link>
            </div>
          ) : !story.isSample && !activeVideoUrl ? (
            <div className="text-center px-6 py-8 text-white/90 max-w-md">
              <Film size={32} className="mx-auto mb-2 text-sage-300" />
              <p className="font-semibold m-0 mb-1">Story is still processing</p>
              <p className="text-xs text-white/75 m-0 mb-4">
                Check generation progress to play this video once ready.
              </p>
              <Link to={`/stories/generate/${encodeURIComponent(story.id)}`}>
                <Button variant="secondary">View progress</Button>
              </Link>
            </div>
          ) : (
                  <Play size={28} className="text-ink ml-1" />
                )}
              </button>
              <span className="absolute bottom-3 left-3 text-white/80 text-xs bg-black/40 rounded-pill px-3 py-1">
                {samplePlaying ? "Sample preview playing…" : "Sample story preview"} · no autoplay sound
              </span>
            </>
          )}
        </div>

        {activeVideoUrl && !videoLoadError && (
          <p className="text-xs text-ink-faint mt-0 mb-4">
            Muted by default (no autoplay sound) — use the player controls to play or unmute when ready.
          </p>
        )}

        <div className="flex items-start justify-between flex-wrap gap-3 mb-6">
          <div>
            <h1 className="text-xl font-semibold text-ink m-0 mb-1.5 flex items-center gap-2">
              {story.title}
              <button
                type="button"
                onClick={() => toggleFavoriteStory(story.id)}
                aria-label={story.favorite ? "Remove from favorites" : "Add to favorites"}
                className="p-1 rounded-lg hover:bg-cream-200/70"
              >
                <Star
                  size={18}
                  className={story.favorite ? "text-yellow-500 fill-yellow-500" : "text-ink-faint"}
                />
              </button>
            </h1>
            <div className="flex items-center gap-2 flex-wrap">
              <Pill tone="neutral">{story.skillArea}</Pill>
              {!story.isSample && (
                <Pill tone="accent">{story.jobKind === "swap" ? "Face Swap" : "AI Video"}</Pill>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {activeVideoUrl && (
              <a
                href={activeVideoUrl}
                download
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-full border-2 border-border text-ink-soft font-semibold px-4 min-h-[44px] hover:bg-cream-100 transition-colors text-sm"
              >
                <Download size={15} /> Download
              </a>
            )}
            {story.jobKind === "video" && relativeOutputPath && (
              <Link to={`/stories/create?mode=swap&targetVideo=${encodeURIComponent(relativeOutputPath)}`}>
                <Button variant="secondary">
                  <Film size={15} /> Face-swap child
                </Button>
              </Link>
            )}
            <Link to={`/stories/${encodeURIComponent(story.id)}/remix`}>
              <Button variant="outline">
                <Shuffle size={16} /> Remix this story
              </Button>
            </Link>
          </div>
        </div>

        {!story.isSample && (story.prompt || story.sourceImage || story.backendJobId) && (
          <Card className="mb-6 bg-cream-100/70 border-border">
            <h2 className="text-sm font-semibold text-ink m-0 mb-2">Story generation details</h2>
            {story.prompt && <p className="text-sm text-ink-soft m-0 mb-2 leading-relaxed">{story.prompt}</p>}
            {story.sourceImage && story.targetVideo && (
              <p className="text-xs font-mono text-ink-soft m-0 mb-2">
                Photo: {story.sourceImage} → Video: {story.targetVideo}
              </p>
            )}
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-faint font-mono">
              {story.backendJobId && <span>Job ID: {story.backendJobId}</span>}
              {story.duration && <span>Duration: {story.duration}s</span>}
            </div>
          </Card>
        )}

        <Card className="mb-6">
          <div className="flex items-center gap-3 mb-4">
            <Mascot mood="curious" size={48} animate={false} />
            <MascotBubble>How did that feel to watch?</MascotBubble>
          </div>
          <EmojiReactionPicker
            value={reaction}
            onChange={(key) => setStoryReaction(story.id, key)}
          />
        </Card>

        <Card>
          <h2 className="text-base font-semibold text-ink m-0 mb-3">Parent feedback log</h2>
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Notes about how your child responded (visible to your care team)…"
            rows={3}
            className="w-full rounded-xl border border-border p-3 outline-none focus:border-sage-500 resize-none"
          />
          <div className="flex items-center gap-3 mt-3">
            <Button onClick={handleSaveNote} disabled={!note.trim()}>
              Save note
            </Button>
            {savedBanner && <span className="text-sage-600 text-sm font-medium">Saved to shared journal ✓</span>}
          </div>
          {reaction && (
            <p className="text-ink-faint text-sm mt-3 mb-0">
              Logged reaction: {REACTIONS.find((r) => r.key === reaction)?.emoji}{" "}
              {REACTIONS.find((r) => r.key === reaction)?.label}
            </p>
          )}
          {story.notes && story.notes.length > 0 && (
            <div className="mt-4 pt-4 border-t border-border flex flex-col gap-2">
              {story.notes.map((entry, idx) => (
                <p key={idx} className="text-sm text-ink-soft bg-cream/70 rounded-xl px-3.5 py-2.5 m-0">
                  {entry}
                </p>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
