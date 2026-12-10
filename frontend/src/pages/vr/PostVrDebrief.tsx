import { useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Mascot } from "../../components/Mascot";
import { Button, Card, EmojiReactionPicker, MascotBubble, Pill, REACTIONS, SectionHeading, type ReactionKey } from "../../components/ui";
import { useApp } from "../../lib/store";
import { VR_SCENARIOS } from "../../mock/data";

function parseInitialFeeling(raw: string | null): ReactionKey | undefined {
  if (!raw) return undefined;
  return REACTIONS.some((r) => r.key === raw) ? (raw as ReactionKey) : undefined;
}

export default function PostVrDebrief() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const scenario = VR_SCENARIOS.find((v) => v.id === id) ?? VR_SCENARIOS[0];

  const completed = searchParams.get("completed") === "true";
  const peersGreeted = searchParams.get("peersGreeted");
  const lang = searchParams.get("lang");
  const notebookChecked = searchParams.get("notebookChecked") === "true";
  const rulesPracticed = searchParams.get("rulesPracticed") === "true";
  const capeWorn = searchParams.get("capeWorn") === "true";
  const sensorySteps = searchParams.get("sensorySteps");

  const { activeChildId, addVrSession } = useApp();
  const [reaction, setReaction] = useState<ReactionKey | undefined>(() =>
    parseInitialFeeling(searchParams.get("feeling"))
  );
  const [notes, setNotes] = useState("");
  const [saved, setSaved] = useState(false);

  async function handleSave() {
    const ratingMap: Record<string, number> = { happy: 5, calm: 4, neutral: 3, anxious: 2, overwhelmed: 1 };
    await addVrSession({
      childId: activeChildId,
      scenarioId: scenario.id,
      title: scenario.title,
      language: lang ?? "hinglish",
      durationSec: 600,
      comfortRating: reaction ? (ratingMap[reaction] ?? 4) : 4,
      notes: notes.trim() || undefined,
      completed,
    });
    setSaved(true);
  }

  return (
    <div data-accent="sage" className="px-4 py-8">
      <div className="max-w-xl mx-auto">
        <SectionHeading eyebrow={scenario.title} title="How did that go?" />

        <div className="flex items-center gap-3 mb-4">
          <Mascot mood="happy" size={56} />
          <MascotBubble>We made it through the {scenario.setting.toLowerCase()} together. Great job today!</MascotBubble>
        </div>

        {(completed || peersGreeted || lang || notebookChecked || rulesPracticed || capeWorn || sensorySteps) && (
          <div className="flex flex-wrap gap-2 mb-4">
            {completed && <Pill>Session completed</Pill>}
            {notebookChecked && <Pill>Notebook checked ★</Pill>}
            {rulesPracticed && <Pill tone="neutral">Classroom rules practiced</Pill>}
            {capeWorn && <Pill>Cape worn calmly</Pill>}
            {sensorySteps && <Pill tone="neutral">{sensorySteps} sensory steps completed</Pill>}
            {peersGreeted && <Pill tone="neutral">Greeted {peersGreeted} classmates</Pill>}
            {lang && <Pill tone="neutral">Language: {lang}</Pill>}
          </div>
        )}

        <Card className="mb-5">
          <p className="text-sm font-semibold text-ink mb-3">For your child: how did it feel?</p>
          <EmojiReactionPicker value={reaction} onChange={setReaction} />
        </Card>

        <Card className="mb-6">
          <p className="text-sm font-semibold text-ink mb-2">For parent / therapist: notes</p>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={3}
            placeholder="What did you notice? Any signs of stress, engagement, or comfort?"
            className="w-full rounded-xl border border-border p-3 outline-none focus:border-sage-500 resize-none"
          />
        </Card>

        {saved ? (
          <Card className="text-center bg-sage-50 border-sage-100">
            <p className="text-sage-800 font-medium m-0 mb-3">Saved to {scenario.title}'s session log ✓</p>
            <Button variant="secondary" onClick={() => navigate("/vr")}>Back to VR library</Button>
          </Card>
        ) : (
          <Button size="lg" className="w-full" onClick={() => void handleSave()}>
            Save debrief
          </Button>
        )}
      </div>
    </div>
  );
}
