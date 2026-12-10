import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { User, Stethoscope } from "lucide-react";
import { Mascot } from "../../components/Mascot";
import { Button, Card, Screen } from "../../components/ui";
import { useApp } from "../../lib/store";
import type { Role } from "../../mock/data";

export default function Login() {
  const [mode, setMode] = useState<"login" | "signup">("signup");
  const [role, setRole] = useState<Role>("parent");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { login, loginWithBackend, registerWithBackend, backendHealth, onboardingComplete } = useApp();
  const navigate = useNavigate();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      if (backendHealth.status === "connected") {
        if (mode === "signup") {
          await registerWithBackend(name.trim() || (role === "parent" ? "Parent" : "Dr. Therapist"), email, password, role);
          navigate("/onboarding/child");
        } else {
          await loginWithBackend(email, password);
          navigate("/dashboard");
        }
      } else {
        login({ name: name || (role === "parent" ? "Parent" : "Dr. Therapist"), email, role });
        navigate(onboardingComplete ? "/dashboard" : "/onboarding/child");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Screen accent="coral" className="flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="flex flex-col items-center mb-6">
          <Mascot mood="wave" size={72} />
          <h1 className="text-2xl font-semibold text-ink mt-3 mb-0">Welcome to Umeed</h1>
          <p className="text-ink-soft text-center mt-1">Gentle practice for real life moments.</p>
        </div>

        <Card>
          <div className="flex bg-cream-100 rounded-pill p-1 mb-6">
            <button
              onClick={() => setMode("signup")}
              className={`flex-1 min-h-[44px] rounded-pill text-sm font-semibold ${mode === "signup" ? "bg-paper shadow-sm text-ink" : "text-ink-faint"}`}
            >
              Sign up
            </button>
            <button
              onClick={() => setMode("login")}
              className={`flex-1 min-h-[44px] rounded-pill text-sm font-semibold ${mode === "login" ? "bg-paper shadow-sm text-ink" : "text-ink-faint"}`}
            >
              Log in
            </button>
          </div>

          <p className="text-sm font-semibold text-ink mb-2">I am a…</p>
          <div className="grid grid-cols-2 gap-3 mb-5">
            <button
              onClick={() => setRole("parent")}
              className={`min-h-[64px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 ${role === "parent" ? "border-coral-500 bg-coral-50" : "border-border"}`}
            >
              <User size={22} className="text-coral-600" />
              <span className="text-sm font-medium">Parent / Caregiver</span>
            </button>
            <button
              onClick={() => setRole("therapist")}
              className={`min-h-[64px] rounded-2xl border-2 flex flex-col items-center justify-center gap-1 ${role === "therapist" ? "border-coral-500 bg-coral-50" : "border-border"}`}
            >
              <Stethoscope size={22} className="text-coral-600" />
              <span className="text-sm font-medium">Therapist</span>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === "signup" && (
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-semibold text-ink">Your name</span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aditi Mittal"
                  className="min-h-[44px] rounded-xl border border-border px-4 focus:border-coral-500 outline-none"
                  required
                />
              </label>
            )}
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">Email</span>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="min-h-[44px] rounded-xl border border-border px-4 focus:border-coral-500 outline-none"
                required
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-semibold text-ink">Password</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 6 characters"
                minLength={6}
                className="min-h-[44px] rounded-xl border border-border px-4 focus:border-coral-500 outline-none"
                required
              />
            </label>
            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-3 py-2 m-0">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" disabled={submitting} className="mt-2">
              {submitting ? "Please wait..." : mode === "signup" ? "Create account" : "Log in"}
            </Button>
          </form>
        </Card>
        {backendHealth.status === "waking" && (
          <p className="text-center text-ink-soft text-xs mt-4">
            Waking up the server from standby — please wait a moment (usually 30–60 seconds).
          </p>
        )}
        {backendHealth.status === "error" && (
          <p className="text-center text-ink-faint text-xs mt-4">
            Backend offline — demo mode will use local browser storage.
          </p>
        )}
      </div>
    </Screen>
  );
}
