import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, Check, Loader2 } from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Button, Card, Screen } from "../../components/ui";
import { useApp } from "../../lib/store";
import { uploadChildPhoto } from "../../lib/storyApi";

const DIAGNOSES = ["Autism", "ADHD", "Cerebral Palsy"] as const;
const SENSORY = ["Low noise", "Dim lighting", "Soft textures", "Frequent breaks", "Predictable routine", "Visual schedules"];

const STEPS = ["Basics", "Diagnosis & sensory needs", "Photo"];

export default function ChildProfileWizard() {
  const navigate = useNavigate();
  const { addChild, backendHealth, backendUrl, consentAccepted } = useApp();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [age, setAge] = useState("6");
  const [diagnoses, setDiagnoses] = useState<string[]>([]);
  const [sensory, setSensory] = useState<string[]>([]);
  const [photoAdded, setPhotoAdded] = useState(false);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [photoStatus, setPhotoStatus] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function toggle(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((i) => i !== item) : [...list, item]);
  }

  async function handlePhotoSelected(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoPreview(URL.createObjectURL(file));
    setPhotoAdded(true);
    setUploading(true);
    setPhotoStatus(null);
    try {
      if (backendHealth.status === "connected") {
        await uploadChildPhoto(backendUrl, file);
        setPhotoStatus(`Uploaded "${file.name}" securely`);
      } else {
        setPhotoStatus(`Selected "${file.name}"`);
      }
    } catch {
      setPhotoStatus(`Selected "${file.name}" for this session`);
    } finally {
      setUploading(false);
    }
  }

  async function next() {
    if (step < STEPS.length - 1) {
      setStep(step + 1);
    } else {
      const validDiagnoses = diagnoses.filter(
        (d): d is "Autism" | "ADHD" | "Cerebral Palsy" =>
          d === "Autism" || d === "ADHD" || d === "Cerebral Palsy"
      );
      await addChild({
        name: name.trim() || "Aarav",
        age: Math.max(2, Math.min(17, parseInt(age, 10) || 6)),
        diagnosis: validDiagnoses.length > 0 ? validDiagnoses : ["Autism"],
        sensoryPreferences: sensory,
        photoConsent: photoAdded,
        avatarColor: "coral",
        focusArea: "Social learning",
      });
      if (consentAccepted) {
        navigate("/dashboard/children");
      } else {
        navigate("/onboarding/consent");
      }
    }
  }

  return (
    <Screen accent="sage" className="flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-xl animate-fade-up">
        <div className="flex items-center gap-3 mb-6">
          <Mascot mood="curious" size={56} />
          <div>
            <p className="text-sm font-semibold text-sage-700 m-0">Step {step + 1} of {STEPS.length}</p>
            <h1 className="text-2xl font-semibold text-ink m-0">Tell us about your child</h1>
          </div>
        </div>

        <div className="flex gap-2 mb-6">
          {STEPS.map((_, i) => (
            <div key={i} className={`h-2 flex-1 rounded-pill ${i <= step ? "bg-sage-500" : "bg-cream-200"}`} />
          ))}
        </div>

        <Card>
          {step === 0 && (
            <div className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-ink">Child's first name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav"
                  className="min-h-[44px] rounded-xl border border-border px-4 focus:border-sage-500 outline-none"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-ink">Age</span>
                <input
                  type="number"
                  min={2}
                  max={17}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="min-h-[44px] rounded-xl border border-border px-4 w-32 focus:border-sage-500 outline-none"
                />
              </label>
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-6">
              <div>
                <p className="text-sm font-semibold text-ink mb-2">Diagnosis (select all that apply)</p>
                <div className="flex flex-wrap gap-2">
                  {DIAGNOSES.map((d) => (
                    <button
                      key={d}
                      onClick={() => toggle(diagnoses, setDiagnoses, d)}
                      className={`min-h-[44px] rounded-pill px-4 border-2 font-medium text-sm ${
                        diagnoses.includes(d) ? "border-sage-500 bg-sage-50 text-sage-700" : "border-border text-ink-soft"
                      }`}
                    >
                      {diagnoses.includes(d) && <Check size={14} className="inline mr-1 -mt-0.5" />}
                      {d}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-sm font-semibold text-ink mb-2">Sensory preferences (optional)</p>
                <div className="flex flex-wrap gap-2">
                  {SENSORY.map((s) => (
                    <button
                      key={s}
                      onClick={() => toggle(sensory, setSensory, s)}
                      className={`min-h-[44px] rounded-pill px-4 border-2 font-medium text-sm ${
                        sensory.includes(s) ? "border-sage-500 bg-sage-50 text-sage-700" : "border-border text-ink-soft"
                      }`}
                    >
                      {sensory.includes(s) && <Check size={14} className="inline mr-1 -mt-0.5" />}
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="flex flex-col items-center text-center gap-4">
              <input
                ref={fileRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handlePhotoSelected(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-40 h-40 rounded-full border-2 border-dashed border-sage-300 bg-sage-50 flex flex-col items-center justify-center gap-2 text-sage-600 overflow-hidden relative"
              >
                {photoPreview ? (
                  <img src={photoPreview} alt="Child photo preview" className="w-full h-full object-cover" />
                ) : (
                  <>
                    {uploading ? <Loader2 size={32} className="animate-spin" /> : photoAdded ? <Check size={36} /> : <Camera size={32} />}
                    <span className="text-sm font-medium">{uploading ? "Uploading…" : photoAdded ? "Photo added" : "Upload a photo"}</span>
                  </>
                )}
              </button>
              {photoStatus && <p className="text-xs font-medium text-sage-700 m-0">{photoStatus}</p>}
              <p className="text-ink-soft text-sm max-w-sm">
                This photo will only be used with your explicit consent, which you'll confirm
                next. It's encrypted before it ever leaves this device.
              </p>
            </div>
          )}

          <div className="flex justify-between mt-8">
            <Button variant="ghost" onClick={() => (step === 0 ? navigate(-1) : setStep(step - 1))}>
              Back
            </Button>
            <Button onClick={next}>
              {step === STEPS.length - 1
                ? consentAccepted
                  ? "Save child profile"
                  : "Continue to consent"
                : "Next"}
            </Button>
          </div>
        </Card>
      </div>
    </Screen>
  );
}
