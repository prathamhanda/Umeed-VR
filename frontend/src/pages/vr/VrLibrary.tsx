import { Link } from "react-router-dom";
import { Glasses, Clock, CheckCircle2 } from "lucide-react";
import { Button, Card, Pill, SectionHeading } from "../../components/ui";
import { ACCENT_BG_50, ACCENT_TEXT_600 } from "../../lib/accent";
import { SCENARIO_ICON } from "../../lib/icons";
import { useApp } from "../../lib/store";
import { VR_SCENARIOS } from "../../mock/data";

export default function VrLibrary() {
  const { activeChildId, vrSessions } = useApp();
  const childSessions = vrSessions.filter((s) => s.childId === activeChildId);

  return (
    <div data-accent="coral">
      <SectionHeading
        title="VR Scenario Library"
        subtitle="Calm, low-stimulation practice environments. A one-tap pause is always available inside every scenario."
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {VR_SCENARIOS.map((v) => {
          const Icon = SCENARIO_ICON[v.id.replace("vr-", "")] ?? Glasses;
          return (
          <Card key={v.id} className="flex flex-col">
            <div className={`h-28 rounded-xl ${ACCENT_BG_50[v.accent]} flex items-center justify-center mb-3`}>
              <Icon size={32} className={ACCENT_TEXT_600[v.accent]} />
            </div>
            <h3 className="font-semibold text-ink m-0 mb-1">{v.title}</h3>
            <p className="text-ink-faint text-sm mb-1">{v.setting}</p>
            <p className="text-ink-soft text-sm mb-3 flex-1">{v.description}</p>
            <p className="flex items-center gap-1.5 text-ink-faint text-xs mb-3">
              <Clock size={13} /> {v.duration}
            </p>
            <Link to={`/vr/${v.id}/pair`}>
              <Button className="w-full">Start</Button>
            </Link>
          </Card>
          );
        })}
      </div>

      {childSessions.length > 0 && (
        <div className="mt-8">
          <h2 className="text-lg font-semibold text-ink mb-3">Recent VR sessions</h2>
          <div className="flex flex-col gap-3">
            {childSessions.slice(0, 5).map((s) => (
              <Card key={s.id} className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-3">
                  <CheckCircle2 size={20} className="text-sage-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-ink text-sm m-0">{s.title}</p>
                    <p className="text-xs text-ink-faint m-0">
                      Language: {s.language} · Comfort: {s.comfortRating}/5 · {s.createdAt.slice(0, 10)}
                    </p>
                    {s.notes && <p className="text-xs text-ink-soft m-0 mt-1">"{s.notes}"</p>}
                  </div>
                </div>
                <Pill tone="neutral">{s.completed ? "Completed" : "Paused early"}</Pill>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
