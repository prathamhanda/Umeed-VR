import { Link } from "react-router-dom";
import { Sparkles, Glasses, ArrowRight, Star } from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Button, Card, MiniTrend, Pill, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { ATEC_HISTORY, CHILDREN, MILESTONES } from "../../mock/data";

export default function Dashboard() {
  const { activeChildId, atecEntries, childrenList, session, stories, vrSessions } = useApp();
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
  const atec = remoteAtec.length > 0 ? remoteAtec : (ATEC_HISTORY[child.id] ?? []);
  const latest = atec[atec.length - 1];
  const overallTrend = atec.map((a) => a.speech + a.sociability + a.sensory + a.behavior);
  const recentStory = stories.find((s) => s.childId === child.id && s.status === "completed");
  const childVrCount = vrSessions.filter((v) => v.childId === child.id).length;
  const recentMilestone =
    [...MILESTONES].reverse().find((m) => m.childId === child.id)?.title ??
    (childVrCount > 0
      ? "Completed a calm VR session"
      : remoteAtec.length > 0
        ? "Completed an ATEC check-in"
        : recentStory
          ? "Ready with first social story"
          : undefined);

  return (
    <div data-accent="coral">
      <div className="flex items-start justify-between gap-4 mb-6 flex-wrap">
        <SectionHeading
          eyebrow={`Hi ${session?.name?.split(" ")[0] ?? "there"}`}
          title={`${child.name}'s week at a glance`}
          subtitle={`This week's focus: ${child.focusArea}`}
        />
        <Mascot mood="happy" size={64} animate={false} />
      </div>

      <div className="grid md:grid-cols-3 gap-5">
        <Card className="md:col-span-2">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-lg font-semibold text-ink m-0">ATEC progress trend</h2>
            <Link to="/progress" className="text-sm font-semibold text-coral-600 flex items-center gap-1">
              View details <ArrowRight size={14} />
            </Link>
          </div>
          {atec.length >= 2 ? (
            <div className="flex items-end gap-6">
              <MiniTrend points={overallTrend} width={280} height={80} />
              <div>
                <p className="text-3xl font-semibold text-ink m-0">{latest.speech + latest.sociability + latest.sensory + latest.behavior}</p>
                <p className="text-ink-faint text-sm m-0">total ATEC score · lower is better</p>
              </div>
            </div>
          ) : atec.length === 1 ? (
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-3xl font-semibold text-ink m-0">{latest.speech + latest.sociability + latest.sensory + latest.behavior}</p>
                <p className="text-ink-faint text-sm m-0">first check-in score · add 1 more for trend chart</p>
              </div>
              <Link to="/progress/atec"><Button variant="secondary">New check-in</Button></Link>
            </div>
          ) : (
            <p className="text-ink-soft">No check-ins yet — complete {child.name}'s first ATEC check-in.</p>
          )}
        </Card>

        <Card className="bg-yellow-50 border-yellow-100">
          <Star size={22} className="text-yellow-600 mb-2" />
          <h2 className="text-base font-semibold text-ink m-0 mb-1">Latest milestone</h2>
          <p className="text-ink-soft text-sm m-0 mb-3">{recentMilestone ?? "No milestones yet"}</p>
          <Link to="/progress/milestones" className="text-sm font-semibold text-yellow-700">View all →</Link>
        </Card>
      </div>

      <div className="grid sm:grid-cols-2 gap-5 mt-5">
        <Card className="border-sage-100">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-sage-50 flex items-center justify-center">
              <Sparkles size={20} className="text-sage-600" />
            </div>
            <h2 className="text-lg font-semibold text-ink m-0">Stories</h2>
          </div>
          <p className="text-ink-soft text-sm mb-4">
            {recentStory ? `Last watched: "${recentStory.title}"` : "No stories yet - create the first one."}
          </p>
          <div className="flex gap-2">
            <Link to="/stories/create"><Button>Create a story</Button></Link>
            <Link to="/stories/library"><Button variant="secondary">Story library</Button></Link>
          </div>
        </Card>

        <Card className="border-coral-100">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-10 h-10 rounded-xl bg-coral-50 flex items-center justify-center">
              <Glasses size={20} className="text-coral-600" />
            </div>
            <h2 className="text-lg font-semibold text-ink m-0">VR training</h2>
          </div>
          <p className="text-ink-soft text-sm mb-4">Practice a calm, guided scenario together.</p>
          <Link to="/vr"><Button>Browse VR scenarios</Button></Link>
        </Card>
      </div>

      <Card className="mt-5 flex flex-col sm:flex-row items-center gap-5 bg-cream-100 border-none">
        <Mascot mood="curious" size={64} animate={false} />
        <div className="flex-1">
          <h2 className="text-base font-semibold text-ink m-0 mb-1">Suggested next activity</h2>
          <p className="text-ink-soft text-sm m-0">
            {atec.length > 0 ? (
              <>Based on {child.name}'s recent check-ins, try the <Pill>Playground Turn-Taking</Pill> story next.</>
            ) : (
              <>Start {child.name}'s journey with a calm <Pill>Playground Turn-Taking</Pill> story or WebXR session.</>
            )}
          </p>
        </div>
        <Link to="/stories/create"><Button variant="outline">Try it</Button></Link>
      </Card>
    </div>
  );
}
