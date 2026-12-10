import { Link } from "react-router-dom";
import { Check, Plus } from "lucide-react";
import { Button, Card, Pill, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { ACCENT_BG_500 } from "../../lib/accent";

export default function ChildSwitcher() {
  const { activeChildId, setActiveChildId, session, childrenList } = useApp();

  return (
    <div data-accent="sage">
      <SectionHeading
        title="Your children"
        subtitle={
          session?.role === "therapist"
            ? "Switch between the children on your caseload."
            : "Switch between your children's profiles."
        }
      />

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {childrenList.map((c) => (
          <Card key={c.id} className={c.id === activeChildId ? "border-sage-400 ring-2 ring-sage-100" : ""}>
            <div className="flex items-center gap-3 mb-3">
              <span className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-semibold text-white ${ACCENT_BG_500[c.avatarColor]}`}>
                {c.name[0]}
              </span>
              <div>
                <h2 className="text-lg font-semibold text-ink m-0">{c.name}</h2>
                <p className="text-ink-faint text-sm m-0">Age {c.age}</p>
              </div>
              {c.id === activeChildId && (
                <span className="ml-auto w-7 h-7 rounded-full bg-sage-500 flex items-center justify-center">
                  <Check size={16} className="text-white" />
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {c.diagnosis.map((d) => (
                <Pill key={d} tone="neutral">{d}</Pill>
              ))}
            </div>
            <p className="text-ink-soft text-sm mb-4">Focus: {c.focusArea}</p>
            <Button
              variant={c.id === activeChildId ? "secondary" : "primary"}
              className="w-full"
              onClick={() => setActiveChildId(c.id)}
            >
              {c.id === activeChildId ? "Currently active" : "Switch to " + c.name}
            </Button>
          </Card>
        ))}

        <Link to="/onboarding/child">
          <Card className="border-dashed border-2 border-sage-300 flex flex-col items-center justify-center text-center h-full min-h-[220px] hover:bg-sage-50 transition-colors">
            <Plus size={28} className="text-sage-500 mb-2" />
            <p className="font-semibold text-ink m-0">Add a child</p>
          </Card>
        </Link>
      </div>
    </div>
  );
}
