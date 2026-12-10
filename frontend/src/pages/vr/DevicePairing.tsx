import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { QrCode, Smartphone, CheckCircle2, Copy, Check } from "lucide-react";
import { Button, Card, SectionHeading } from "../../components/ui";
import { VR_SCENARIOS } from "../../mock/data";

const STEPS = [
  "Open the Umeed link below on your phone",
  "Slide your phone into the Cardboard viewer, wide side first",
  "Fold the flap closed and hand it to your child",
  "Tap or gaze to start the guided session",
];

export default function DevicePairing() {
  const { id } = useParams();
  const navigate = useNavigate();
  const scenario = VR_SCENARIOS.find((v) => v.id === id) ?? VR_SCENARIOS[0];
  const [copied, setCopied] = useState(false);

  const mobileUrl = `${window.location.origin}/vr/${scenario.id}/briefing`;

  function handleCopy() {
    void navigator.clipboard?.writeText(mobileUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div data-accent="sage" className="px-4 py-8">
      <div className="max-w-xl mx-auto">
        <SectionHeading eyebrow={scenario.title} title="Pair your device" subtitle="Open on your phone for Cardboard VR, or continue directly on desktop." />

        <div className="grid sm:grid-cols-2 gap-5">
          <Card className="flex flex-col items-center justify-center text-center">
            <div className="w-36 h-36 rounded-2xl bg-cream-100 flex items-center justify-center mb-3">
              <QrCode size={92} className="text-ink" />
            </div>
            <p className="text-ink-faint text-xs break-all m-0 mb-3">{mobileUrl}</p>
            <Button type="button" variant="secondary" onClick={handleCopy}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Link copied" : "Copy mobile link"}
            </Button>
          </Card>

          <Card>
            <div className="flex items-center gap-2 mb-3">
              <Smartphone size={20} className="text-sage-600" />
              <h3 className="font-semibold text-ink m-0">Cardboard setup</h3>
            </div>
            <ol className="flex flex-col gap-3 m-0 pl-0 list-none">
              {STEPS.map((s, i) => (
                <li key={i} className="flex items-start gap-3">
                  <span className="w-6 h-6 rounded-full bg-sage-50 text-sage-700 text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                    {i + 1}
                  </span>
                  <span className="text-ink-soft text-sm">{s}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <Card className="mt-5 flex items-center gap-3 bg-sage-50 border-sage-100">
          <CheckCircle2 size={22} className="text-sage-600 shrink-0" />
          <p className="text-sage-800 text-sm m-0">
            Once paired, you'll always be able to remove the headset or tap the pause gesture - no confirmation needed.
          </p>
        </Card>

        <Button size="lg" className="w-full mt-6" onClick={() => navigate(`/vr/${scenario.id}/briefing`)}>
          Device paired - continue
        </Button>
      </div>
    </div>
  );
}
