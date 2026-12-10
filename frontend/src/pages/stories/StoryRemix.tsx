import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { AlertCircle, ArrowLeft, Loader2, Shuffle } from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Button, Card, MascotBubble } from "../../components/ui";
import { useApp } from "../../lib/store";
import { CHILDREN, STORY_TEMPLATES } from "../../mock/data";
import { createVideoStoryJob, BYTEDANCE_T2V_MODEL } from "../../lib/storyApi";

const LOCATIONS = ["Home classroom", "New classroom", "Local park", "Community center"];
const CHARACTERS = ["Just my child", "Child + one friend", "Child + sibling", "Child + whole class"];

export default function StoryRemix() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { stories, activeChildId, backendUrl, addStory, childrenList } = useApp();

  const decodedId = id ? decodeURIComponent(id) : undefined;
  const story = stories.find((s) => s.id === decodedId) ?? stories[0];
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const template = STORY_TEMPLATES.find((t) => t.id === story.templateId);

  const [location, setLocation] = useState(LOCATIONS[0]);
  const [characters, setCharacters] = useState(CHARACTERS[0]);
  const [extraNote, setExtraNote] = useState("");
  const [remixing, setRemixing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function startRemix() {
    setError(null);
    setRemixing(true);
    const baseContext =
      story.prompt ||
      `A calm, reassuring social story video for ${child.name} (age ${child.age}) based on "${story.title}" (${template?.description ?? story.skillArea}).`;
    const remixPrompt = `${baseContext} Remix setting: ${location}. Cast: ${characters}.${extraNote.trim() ? ` Additional adjustment: ${extraNote.trim()}.` : ""} Warm, gentle pacing, soft lighting, sensory-friendly storybook realism.`;

    try {
      const remixDuration: 5 | 10 = story.duration === 10 ? 10 : 5;
      const resp = await createVideoStoryJob(backendUrl, {
        model: BYTEDANCE_T2V_MODEL,
        prompt: remixPrompt,
        duration: remixDuration,
        resolution: "720p",
        aspect_ratio: "16:9",
      });
      const nextId = `video-${resp.job_id}`;
      addStory({
        id: nextId,
        backendJobId: resp.job_id,
        jobKind: "video",
        status: resp.status,
        model: resp.model,
        prompt: remixPrompt,
        duration: remixDuration,
        aspectRatio: "16:9",
        templateId: story.templateId,
        childId: child.id,
        title: `${story.title} (${location})`,
        skillArea: story.skillArea,
        createdAt: resp.created_at.slice(0, 10),
        favorite: false,
        accent: story.accent,
        thumbnail: story.thumbnail,
        isSample: false,
      });
      navigate(`/stories/generate/${encodeURIComponent(nextId)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start remix generation.");
      setRemixing(false);
    }
  }

  return (
    <div data-accent="coral" className="px-2 py-4 sm:px-4 sm:py-6">
      <div className="max-w-xl mx-auto">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="flex items-center gap-1.5 text-ink-soft text-sm font-medium mb-4 min-h-[44px]"
        >
          <ArrowLeft size={16} /> Back
        </button>

        <div className="flex items-center gap-3 mb-6">
          <Mascot mood="curious" size={56} />
          <div>
            <h1 className="text-2xl font-semibold text-ink m-0">Remix "{story.title}"</h1>
            <p className="text-ink-soft m-0 text-sm">
              Adjust the setting or cast and generate a fresh social story variation.
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 rounded-2xl border border-coral-300 bg-coral-50 px-4 py-3 text-sm text-coral-700 flex items-start gap-2">
            <AlertCircle size={17} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <Card className="mb-4">
          <p className="text-sm font-semibold text-ink mb-2">
            Base story: {template?.title ?? story.title}
          </p>
          <p className="text-sm font-semibold text-ink mb-2 mt-4">Location</p>
          <div className="flex flex-wrap gap-2">
            {LOCATIONS.map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setLocation(l)}
                className={`min-h-[44px] px-4 rounded-pill text-sm font-medium border-2 ${
                  location === l
                    ? "border-coral-500 bg-coral-50 text-coral-700"
                    : "border-border text-ink-soft"
                }`}
              >
                {l}
              </button>
            ))}
          </div>

          <p className="text-sm font-semibold text-ink mb-2 mt-5">Who's in the story</p>
          <div className="flex flex-wrap gap-2">
            {CHARACTERS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCharacters(c)}
                className={`min-h-[44px] px-4 rounded-pill text-sm font-medium border-2 ${
                  characters === c
                    ? "border-coral-500 bg-coral-50 text-coral-700"
                    : "border-border text-ink-soft"
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <div className="mt-5">
            <label htmlFor="remix-note" className="block text-sm font-semibold text-ink mb-1.5">
              Optional tweak
            </label>
            <input
              id="remix-note"
              type="text"
              value={extraNote}
              onChange={(e) => setExtraNote(e.target.value)}
              placeholder="e.g. Include noise-canceling headphones or a favorite blue backpack"
              className="w-full rounded-xl border border-border bg-cream/40 px-3.5 py-2.5 text-sm text-ink outline-none focus:border-coral-500 focus:bg-paper"
            />
          </div>
        </Card>

        <div className="flex items-center gap-3 mb-4">
          <Mascot mood="happy" size={40} animate={false} />
          <MascotBubble>
            Nice choice! We'll generate a tailored variation set in {location.toLowerCase()} with {characters.toLowerCase()}.
          </MascotBubble>
        </div>

        <Button size="lg" onClick={startRemix} disabled={remixing}>
          {remixing ? (
            <>
              <Loader2 size={18} className="animate-spin" /> Sending remix…
            </>
          ) : (
            <>
              <Shuffle size={18} /> Generate remix
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
