import { Link } from "react-router-dom";
import { ClipboardList, MessageCircle, Download, Award } from "lucide-react";
import { Button, Card, MiniTrend, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { ATEC_HISTORY, CHILDREN } from "../../mock/data";

const DOMAINS: { key: "speech" | "sociability" | "sensory" | "behavior"; label: string; color: string }[] = [
  { key: "speech", label: "Speech", color: "var(--color-coral-500)" },
  { key: "sociability", label: "Sociability", color: "var(--color-sage-500)" },
  { key: "sensory", label: "Sensory", color: "var(--color-yellow-500)" },
  { key: "behavior", label: "Behavior", color: "var(--color-trust-500)" },
];

export default function ProgressDashboard() {
  const { activeChildId, atecEntries, childrenList } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const remoteAtec = atecEntries
    .filter((a) => a.childId === child.id)
    .map((a) => ({
      speech: a.speechScore,
      sociability: a.sociabilityScore,
      sensory: a.sensoryScore,
      behavior: a.healthScore,
    }))
    .reverse();
  const history = remoteAtec.length > 0 ? remoteAtec : (ATEC_HISTORY[child.id] ?? []);
  const latest = history[history.length - 1];
  const first = history[0];

  return (
    <div data-accent="sage">
      <div className="flex items-start justify-between flex-wrap gap-4 mb-6">
        <SectionHeading title={`${child.name}'s progress`} subtitle="Domain-wise trends from ATEC check-ins over time." />
        <Link to="/progress/atec"><Button><ClipboardList size={18} /> New check-in</Button></Link>
      </div>

      {history.length < 2 ? (
        <Card className="text-center py-10">
          <p className="text-ink-soft mb-4">Not enough check-ins yet to chart a trend for {child.name}.</p>
          <Link to="/progress/atec"><Button>Complete first check-in</Button></Link>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 gap-5 mb-6">
          {DOMAINS.map((d) => {
            const points = history.map((h) => h[d.key]);
            const delta = first[d.key] - latest[d.key];
            return (
              <Card key={d.key}>
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-semibold text-ink m-0">{d.label}</h3>
                  <span className={`text-sm font-semibold ${delta >= 0 ? "text-sage-600" : "text-coral-600"}`}>
                    {delta >= 0 ? "▼" : "▲"} {Math.abs(delta)} pts
                  </span>
                </div>
                <MiniTrend points={points} color={d.color} width={260} height={70} />
                <p className="text-ink-faint text-xs mt-2">Lower score = fewer symptoms reported</p>
              </Card>
            );
          })}
        </div>
      )}

      <div className="grid sm:grid-cols-3 gap-4">
        <Link to="/progress/milestones">
          <Card className="hover:shadow-md transition-shadow h-full">
            <Award size={22} className="text-yellow-600 mb-2" />
            <h3 className="font-semibold text-ink m-0 mb-1">Milestones</h3>
            <p className="text-ink-faint text-sm m-0">Celebrate steady wins</p>
          </Card>
        </Link>
        <Link to="/progress/messages">
          <Card className="hover:shadow-md transition-shadow h-full">
            <MessageCircle size={22} className="text-coral-600 mb-2" />
            <h3 className="font-semibold text-ink m-0 mb-1">Care team journal</h3>
            <p className="text-ink-faint text-sm m-0">Shared notes & messages</p>
          </Card>
        </Link>
        <Link to="/progress/reports">
          <Card className="hover:shadow-md transition-shadow h-full">
            <Download size={22} className="text-sage-600 mb-2" />
            <h3 className="font-semibold text-ink m-0 mb-1">Reports</h3>
            <p className="text-ink-faint text-sm m-0">Export a PDF summary</p>
          </Card>
        </Link>
      </div>
    </div>
  );
}
