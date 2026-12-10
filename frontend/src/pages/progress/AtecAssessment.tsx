import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Mascot } from "../../components/Mascot";
import { Button, Card, ProgressBar, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { CHILDREN } from "../../mock/data";

interface Question {
  domain: "Speech" | "Sociability" | "Sensory" | "Behavior";
  text: string;
}

const QUESTIONS: Question[] = [
  { domain: "Speech", text: "Uses meaningful words or phrases to communicate needs." },
  { domain: "Speech", text: "Responds appropriately to their name being called." },
  { domain: "Sociability", text: "Makes eye contact during conversation or play." },
  { domain: "Sociability", text: "Shows interest in playing with other children." },
  { domain: "Sensory", text: "Tolerates everyday sounds without distress." },
  { domain: "Sensory", text: "Comfortable with new textures (clothing, food, surfaces)." },
  { domain: "Behavior", text: "Transitions between activities without prolonged distress." },
  { domain: "Behavior", text: "Follows a two-step instruction." },
];

const SCALE = [
  { value: 0, label: "Not true" },
  { value: 1, label: "Somewhat true" },
  { value: 2, label: "Very true" },
];

export default function AtecAssessment() {
  const { activeChildId, addAtecEntry, childrenList } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const navigate = useNavigate();
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [submitted, setSubmitted] = useState(false);
  const answeredCount = Object.keys(answers).length;

  async function handleSubmitAtec() {
    // Questions are positively phrased ("Uses meaningful words..."); invert so "Very true" = 0 symptom points (lower = better)
    const symptom = (idx: number) => Math.max(0, 2 - (answers[idx] ?? 0));
    const speechScore = symptom(0) + symptom(1);
    const sociabilityScore = symptom(2) + symptom(3);
    const sensoryScore = symptom(4) + symptom(5);
    const healthScore = symptom(6) + symptom(7);
    await addAtecEntry({
      childId: child.id,
      speechScore,
      sociabilityScore,
      sensoryScore,
      healthScore,
    });
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <div data-accent="sage" className="flex items-center justify-center px-4 py-10">
        <div className="max-w-md text-center animate-fade-up">
          <Mascot mood="happy" size={100} />
          <h1 className="text-2xl font-semibold text-ink mt-4 mb-2">Check-in saved</h1>
          <p className="text-ink-soft mb-6">
            Thanks for completing {child.name}'s ATEC check-in. Your therapist will see this update too.
          </p>
          <div className="flex gap-3 justify-center">
            <Button onClick={() => navigate("/progress")}>View progress dashboard</Button>
            <Button variant="secondary" onClick={() => navigate("/dashboard")}>Back to dashboard</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-accent="sage">
      <SectionHeading
        title="ATEC check-in"
        subtitle={`A short, periodic questionnaire about ${child.name}'s progress - takes about 3 minutes.`}
      />

      <div className="mb-6 max-w-2xl">
        <ProgressBar value={answeredCount} max={QUESTIONS.length} />
        <p className="text-ink-faint text-sm mt-2">{answeredCount} of {QUESTIONS.length} answered</p>
      </div>

      <div className="flex flex-col gap-4 max-w-2xl">
        {QUESTIONS.map((q, i) => (
          <Card key={i}>
            <p className="text-xs font-semibold text-sage-600 uppercase tracking-wide mb-1">{q.domain}</p>
            <p className="text-ink font-medium mb-3">{q.text}</p>
            <div className="grid grid-cols-3 gap-2">
              {SCALE.map((s) => (
                <button
                  key={s.value}
                  onClick={() => setAnswers((a) => ({ ...a, [i]: s.value }))}
                  className={`min-h-[48px] rounded-xl border-2 text-sm font-medium ${
                    answers[i] === s.value ? "border-sage-500 bg-sage-50 text-sage-700" : "border-border text-ink-soft"
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </Card>
        ))}
      </div>

      <Button
        size="lg"
        className="mt-6"
        disabled={answeredCount < QUESTIONS.length}
        onClick={() => void handleSubmitAtec()}
      >
        Save check-in
      </Button>
    </div>
  );
}
