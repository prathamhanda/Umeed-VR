import { Star, Leaf, Sun, Heart } from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Card, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { CHILDREN, MILESTONES } from "../../mock/data";

const ICONS = { star: Star, leaf: Leaf, sun: Sun, heart: Heart } as const;

export default function Milestones() {
  const { activeChildId, childrenList } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const milestones = MILESTONES.filter((m) => m.childId === activeChildId);

  return (
    <div data-accent="yellow">
      <SectionHeading
        title="Milestones"
        subtitle={`Predictable celebrations for ${child.name} - the same friendly moment, every single time.`}
      />

      {milestones.length === 0 ? (
        <Card className="text-center py-10">
          <p className="text-ink-soft">No milestones yet - they'll appear here as {child.name} completes activities.</p>
        </Card>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {milestones.map((m) => {
            const Icon = ICONS[m.icon];
            return (
              <Card key={m.id} className="text-center bg-yellow-50 border-yellow-100">
                <div className="flex flex-col items-center gap-3">
                  <Mascot mood="happy" size={64} animate={false} />
                  <div className="w-10 h-10 rounded-full bg-yellow-500 flex items-center justify-center -mt-8 border-4 border-yellow-50">
                    <Icon size={18} className="text-white" />
                  </div>
                  <h3 className="font-semibold text-ink m-0">{m.title}</h3>
                  <p className="text-ink-faint text-xs m-0">Earned {m.earnedAt}</p>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-6 bg-cream-100 border-none">
        <p className="text-ink-soft text-sm m-0">
          Every milestone plays the same gentle chime and the same mascot animation - no streaks,
          no countdowns, no leaderboard. Progress here is always about {child.name}, not a comparison.
        </p>
      </Card>
    </div>
  );
}
