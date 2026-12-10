import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Sparkles, Glasses, Star } from "lucide-react";
import { Card, Pill, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { VR_SCENARIOS } from "../../mock/data";

type FilterType = "all" | "story" | "vr";

export default function ActivityLibrary() {
  const { activeChildId, stories: allStories } = useApp();
  const [query, setQuery] = useState("");
  const [type, setType] = useState<FilterType>("all");

  const stories = useMemo(
    () => allStories.filter((s) => s.childId === activeChildId && s.title.toLowerCase().includes(query.toLowerCase())),
    [allStories, activeChildId, query]
  );
  const vr = useMemo(
    () => VR_SCENARIOS.filter((v) => v.title.toLowerCase().includes(query.toLowerCase())),
    [query]
  );

  return (
    <div data-accent="coral">
      <SectionHeading title="Activity Library" subtitle="Every story and VR scenario in one searchable place." />

      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-paper px-4 min-h-[44px] flex-1">
          <Search size={18} className="text-ink-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search stories and scenarios…"
            className="outline-none flex-1 bg-transparent"
          />
        </div>
        <div className="flex gap-2">
          {(["all", "story", "vr"] as FilterType[]).map((t) => (
            <button
              key={t}
              onClick={() => setType(t)}
              className={`min-h-[44px] px-4 rounded-pill font-medium text-sm border-2 ${
                type === t ? "border-coral-500 bg-coral-50 text-coral-700" : "border-border text-ink-soft"
              }`}
            >
              {t === "all" ? "All" : t === "story" ? "Stories" : "VR"}
            </button>
          ))}
        </div>
      </div>

      {(type === "all" || type === "story") && (
        <section className="mb-8">
          <h2 className="text-lg font-semibold text-ink mb-3 flex items-center gap-2">
            <Sparkles size={18} className="text-sage-600" /> Stories
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {stories.map((s) => (
              <Link
                key={s.id}
                to={
                  s.status === "pending" || s.status === "processing" || s.status === "failed"
                    ? `/stories/generate/${encodeURIComponent(s.id)}`
                    : `/stories/${encodeURIComponent(s.id)}`
                }
              >
                <Card className="h-full hover:shadow-md transition-shadow">
                  <div className="h-24 rounded-xl bg-sage-50 flex items-center justify-center mb-3">
                    <Sparkles size={28} className="text-sage-400" />
                  </div>
                  <h3 className="font-semibold text-ink m-0 mb-1 flex items-center gap-1.5">
                    {s.title} {s.favorite && <Star size={14} className="text-yellow-500 fill-yellow-500" />}
                  </h3>
                  <Pill tone="neutral">{s.skillArea}</Pill>
                </Card>
              </Link>
            ))}
            {stories.length === 0 && <p className="text-ink-faint">No stories match your search.</p>}
          </div>
        </section>
      )}

      {(type === "all" || type === "vr") && (
        <section>
          <h2 className="text-lg font-semibold text-ink mb-3 flex items-center gap-2">
            <Glasses size={18} className="text-coral-600" /> VR Scenarios
          </h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {vr.map((v) => (
              <Link key={v.id} to={`/vr/${v.id}/pair`}>
                <Card className="h-full hover:shadow-md transition-shadow">
                  <div className="h-24 rounded-xl bg-coral-50 flex items-center justify-center mb-3">
                    <Glasses size={28} className="text-coral-400" />
                  </div>
                  <h3 className="font-semibold text-ink m-0 mb-1">{v.title}</h3>
                  <p className="text-ink-faint text-sm m-0">{v.setting} · {v.duration}</p>
                </Card>
              </Link>
            ))}
            {vr.length === 0 && <p className="text-ink-faint">No scenarios match your search.</p>}
          </div>
        </section>
      )}
    </div>
  );
}
