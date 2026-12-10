import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Hand, Languages, ShieldAlert } from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Button, Card, MascotBubble, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { CHILDREN, VR_SCENARIOS } from "../../mock/data";

const VR_LANGUAGES = [
  { code: "hinglish", label: "Hinglish" },
  { code: "en", label: "English (India)" },
  { code: "hi", label: "हिन्दी (Hindi)" },
  { code: "pa", label: "ਪੰਜਾਬੀ (Punjabi)" },
  { code: "mr", label: "मराठी (Marathi)" },
  { code: "ta", label: "தமிழ் (Tamil)" },
  { code: "te", label: "తెలుగు (Telugu)" },
  { code: "bn", label: "বাংলা (Bengali)" },
  { code: "gu", label: "ગુજરાતી (Gujarati)" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)" },
] as const;

const WEBXR_SCENARIO_PATHS: Record<string, string> = {
  "vr-classroom": "/vr-classroom/index.html",
  "vr-barbershop": "/vr-barbershop/index.html",
};

export default function PreVrBriefing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { activeChildId, accessibility, childrenList } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const scenario = VR_SCENARIOS.find((v) => v.id === id) ?? VR_SCENARIOS[0];
  const [lang, setLang] = useState<string>("hinglish");

  const webXrPath = WEBXR_SCENARIO_PATHS[scenario.id];

  function startSession() {
    if (webXrPath) {
      const returnUrl = `${window.location.origin}/vr/${scenario.id}/debrief`;
      const qs = new URLSearchParams({
        child: child.name,
        lang,
        sound: String(accessibility.soundEnabled),
        returnUrl,
      });
      window.location.href = `${webXrPath}?${qs.toString()}`;
      return;
    }
    navigate(`/vr/${scenario.id}/debrief`);
  }

  return (
    <div data-accent="coral" className="px-4 py-8">
      <div className="max-w-xl mx-auto text-center">
        <SectionHeading eyebrow={scenario.title} title="Before we begin" />

        <Mascot mood="calm" size={120} />
        <MascotBubble className="text-left mt-4 mb-6">
          Hi {child.name}, it's me. We're about to visit the {scenario.setting.toLowerCase()} together. Take your time -
          I'll be right here the whole time, and you can stop whenever you want.
        </MascotBubble>

        {Boolean(webXrPath) && (
          <Card className="text-left mb-4 border-coral-100">
            <div className="flex items-center gap-2 mb-3">
              <Languages size={20} className="text-coral-600" />
              <h3 className="font-semibold text-ink m-0">Spoken language in VR</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {VR_LANGUAGES.map((l) => (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => setLang(l.code)}
                  className={`min-h-[44px] px-3.5 rounded-pill text-sm font-medium border-2 transition-colors ${
                    lang === l.code
                      ? "border-coral-500 bg-coral-50 text-coral-700"
                      : "border-border text-ink-soft hover:bg-cream-100"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          </Card>
        )}

        <Card className="text-left mb-4 border-coral-100">
          <div className="flex items-center gap-2 mb-2">
            <Hand size={20} className="text-coral-600" />
            <h3 className="font-semibold text-ink m-0">The pause control</h3>
          </div>
          <p className="text-ink-soft text-sm m-0">
            Look at the Pause button at the bottom of your desk anytime to take a calm breathing break,
            or look at Exit to return here immediately - no menus, no delay.
          </p>
        </Card>

        <Card className="text-left mb-6 bg-cream-100 border-none">
          <div className="flex items-center gap-2 mb-2">
            <ShieldAlert size={20} className="text-ink-soft" />
            <h3 className="font-semibold text-ink m-0">What to expect</h3>
          </div>
          <p className="text-ink-soft text-sm m-0">
            Calm lighting, no sudden sounds, and no flashing at any point. The scenario lasts about {scenario.duration}.
          </p>
        </Card>

        <Button size="lg" className="w-full" onClick={startSession}>
          I'm ready to begin
        </Button>
        <p className="text-ink-faint text-xs mt-3">This starts the {scenario.title} scenario now.</p>
      </div>
    </div>
  );
}
