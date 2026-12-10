import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Lock, Cpu, EyeOff, Trash2, CheckCircle2 } from "lucide-react";
import { Button, Card, Screen, TrustBadge } from "../../components/ui";
import { useApp } from "../../lib/store";

const PIPELINE_STEPS = [
  { icon: Lock, title: "Authenticated & scoped", body: "Your child's photos and records are scoped strictly to your JWT-authenticated account over encrypted transport." },
  { icon: Cpu, title: "TEE roadmap (Nitro Enclaves)", body: "Hardware-isolated Trusted Execution Environment processing is our proposed confidential-compute architecture (currently in development)." },
  { icon: EyeOff, title: "Never used for training", body: "Your child's likeness is never used to train shared models and is never shown to, or shared with, anyone outside your care team." },
  { icon: Trash2, title: "Deletable anytime", body: "You can permanently delete any photo or generated video at any time from Settings - deletion is immediate and irreversible." },
];

export default function Consent() {
  const navigate = useNavigate();
  const { acceptConsent, consentAccepted } = useApp();
  const [agreed, setAgreed] = useState({
    photo: consentAccepted,
    storage: consentAccepted,
    careTeam: consentAccepted,
  });
  const allAgreed = agreed.photo && agreed.storage && agreed.careTeam;

  async function handleContinue() {
    await acceptConsent();
    navigate(consentAccepted ? "/settings/privacy" : "/onboarding/tour");
  }

  return (
    <Screen accent="trust" className="px-4 py-10">
      <div className="max-w-2xl mx-auto animate-fade-up">
        <div className="text-center mb-8">
          <div className="inline-flex w-16 h-16 rounded-full bg-trust-50 items-center justify-center mb-3">
            <ShieldCheck size={32} className="text-trust-500" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-semibold text-ink m-0">Consent & data privacy</h1>
          <p className="text-ink-soft mt-2">
            Before we generate anything, here's exactly what happens to your child's photo and data.
          </p>
          <div className="mt-4"><TrustBadge /></div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {PIPELINE_STEPS.map((s, i) => (
            <Card key={i} className="border-trust-100">
              <div className="w-10 h-10 rounded-xl bg-trust-50 flex items-center justify-center mb-3">
                <s.icon size={20} className="text-trust-500" />
              </div>
              <h3 className="text-[15px] font-semibold text-ink m-0 mb-1">{s.title}</h3>
              <p className="text-ink-soft text-sm m-0">{s.body}</p>
            </Card>
          ))}
        </div>

        <Card className="border-trust-100">
          <h2 className="text-lg font-semibold text-ink m-0 mb-4">Please confirm you understand and consent</h2>
          <div className="flex flex-col gap-3">
            <ConsentRow
              checked={agreed.photo}
              onChange={(v) => setAgreed((a) => ({ ...a, photo: v }))}
              label="I consent to my child's photo being used to generate personalized story videos, using the encrypted pipeline described above."
            />
            <ConsentRow
              checked={agreed.storage}
              onChange={(v) => setAgreed((a) => ({ ...a, storage: v }))}
              label="I understand generated videos are stored encrypted and I can delete them permanently at any time."
            />
            <ConsentRow
              checked={agreed.careTeam}
              onChange={(v) => setAgreed((a) => ({ ...a, careTeam: v }))}
              label="I agree that assigned therapists on our care team may view progress and generated content for this child."
            />
          </div>
          <div className="flex flex-col gap-2 mt-6">
            <Button size="lg" disabled={!allAgreed} onClick={() => void handleContinue()} className="w-full">
              {consentAccepted ? "Save & return to Privacy Settings" : "I agree - continue"}
            </Button>
            {consentAccepted && (
              <Button variant="secondary" size="md" onClick={() => navigate("/settings/privacy")} className="w-full">
                Back to Privacy & Security
              </Button>
            )}
          </div>
          <p className="text-ink-faint text-xs text-center mt-3">
            You can review or withdraw consent anytime in Settings → Privacy & Security.
          </p>
        </Card>
      </div>
    </Screen>
  );
}

function ConsentRow({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      onClick={() => onChange(!checked)}
      className="flex items-start gap-3 text-left rounded-2xl border border-border p-4 hover:bg-trust-50/40 min-h-[44px]"
    >
      <span
        className={`shrink-0 w-6 h-6 rounded-md border-2 flex items-center justify-center mt-0.5 ${
          checked ? "bg-trust-500 border-trust-500" : "border-border"
        }`}
      >
        {checked && <CheckCircle2 size={16} className="text-white" />}
      </span>
      <span className="text-ink text-[15px] leading-relaxed">{label}</span>
    </button>
  );
}
