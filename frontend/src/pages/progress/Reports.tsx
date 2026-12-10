import { useState } from "react";
import { FileDown, Check } from "lucide-react";
import { Button, Card, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { ATEC_HISTORY, CHILDREN, MILESTONES } from "../../mock/data";

const SECTIONS = [
  { key: "atec", label: "ATEC score history" },
  { key: "milestones", label: "Milestones earned" },
  { key: "stories", label: "Story activity summary" },
  { key: "vr", label: "VR session summary" },
  { key: "notes", label: "Care team journal notes" },
];

export default function Reports() {
  const { activeChildId, atecEntries, childrenList, messages, stories, vrSessions } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const [selected, setSelected] = useState<string[]>(SECTIONS.map((s) => s.key));
  const [generated, setGenerated] = useState(false);
  const remoteAtec = atecEntries.filter((a) => a.childId === child.id);
  const history = remoteAtec.length > 0
    ? remoteAtec.map((a) => ({
        date: a.createdAt,
        speech: a.speechScore,
        sociability: a.sociabilityScore,
        sensory: a.sensoryScore,
        behavior: a.healthScore,
      }))
    : (ATEC_HISTORY[child.id] ?? []);
  const dynamicMilestones =
    (vrSessions.some((v) => v.childId === child.id) ? 1 : 0) +
    (atecEntries.some((a) => a.childId === child.id) ? 1 : 0) +
    (stories.some((s) => s.childId === child.id && !s.isSample && s.status === "completed") ? 1 : 0);
  const milestoneCount = MILESTONES.filter((m) => m.childId === child.id).length + dynamicMilestones;

  function handleExportJson() {
    const payload = {
      child,
      generatedAt: new Date().toISOString(),
      atecHistory: selected.includes("atec") ? history : undefined,
      stories: selected.includes("stories") ? stories.filter((s) => s.childId === child.id) : undefined,
      vrSessions: selected.includes("vr") ? vrSessions.filter((v) => v.childId === child.id) : undefined,
      notes: selected.includes("notes") ? messages.filter((m) => m.childId === child.id) : undefined,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `umeed-${child.name.toLowerCase()}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
    setGenerated(true);
  }

  function handlePrintPdf() {
    setGenerated(true);
    window.print();
  }

  function toggle(key: string) {
    setSelected((s) => (s.includes(key) ? s.filter((k) => k !== key) : [...s, key]));
  }

  return (
    <div data-accent="sage">
      <SectionHeading
        title="Reports & export"
        subtitle={`Build a clean PDF summary of ${child.name}'s progress for clinicians or school.`}
      />

      <div className="grid sm:grid-cols-2 gap-5">
        <Card>
          <h2 className="text-base font-semibold text-ink mb-3">Include in report</h2>
          <div className="flex flex-col gap-2">
            {SECTIONS.map((s) => (
              <button
                key={s.key}
                onClick={() => toggle(s.key)}
                className="flex items-center gap-3 min-h-[44px] text-left"
              >
                <span
                  className={`w-6 h-6 rounded-md border-2 flex items-center justify-center shrink-0 ${
                    selected.includes(s.key) ? "bg-sage-500 border-sage-500" : "border-border"
                  }`}
                >
                  {selected.includes(s.key) && <Check size={14} className="text-white" />}
                </span>
                <span className="text-ink text-[15px]">{s.label}</span>
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-2 mt-5">
            <Button className="w-full" onClick={handlePrintPdf} disabled={selected.length === 0}>
              <FileDown size={18} /> Print / Save as PDF
            </Button>
            <Button variant="secondary" className="w-full" onClick={handleExportJson} disabled={selected.length === 0}>
              Download JSON Summary
            </Button>
          </div>
        </Card>

        <Card className="bg-paper">
          <h2 className="text-base font-semibold text-ink mb-3">Preview</h2>
          <div className="rounded-xl border border-border p-4 text-sm text-ink-soft bg-cream-100">
            <p className="font-semibold text-ink mb-1">{child.name} - Progress Summary</p>
            <p className="text-ink-faint text-xs mb-3">Generated for clinicians & schools</p>
            {selected.includes("atec") && (
              <p className="mb-2">
                <strong>ATEC:</strong> {history.length} check-ins on file, most recent {history[history.length - 1]?.date ?? "-"}.
              </p>
            )}
            {selected.includes("milestones") && <p className="mb-2"><strong>Milestones:</strong> {milestoneCount} earned.</p>}
            {selected.includes("stories") && <p className="mb-2"><strong>Stories:</strong> personalized story activity included.</p>}
            {selected.includes("vr") && <p className="mb-2"><strong>VR:</strong> session summaries included.</p>}
            {selected.includes("notes") && <p className="mb-2"><strong>Journal:</strong> shared care team notes included.</p>}
          </div>
          {generated && (
            <p className="text-sage-600 font-medium text-sm mt-4">
              Report exported ✓ Ready for your clinician or educator.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
