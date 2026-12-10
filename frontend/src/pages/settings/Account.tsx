import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { User, CreditCard, Check, LogOut } from "lucide-react";
import { Button, Card, Pill, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";

const TABS = [
  { to: "/settings/account", label: "Account & Subscription" },
  { to: "/settings/accessibility", label: "Accessibility" },
  { to: "/settings/privacy", label: "Privacy & Security" },
];

export function SettingsTabs() {
  const location = useLocation();
  return (
    <div className="flex gap-2 mb-6 flex-wrap">
      {TABS.map((t) => (
        <NavLink
          key={t.to}
          to={t.to}
          className={`min-h-[44px] px-4 rounded-pill text-sm font-medium border-2 flex items-center ${
            location.pathname === t.to ? "border-coral-500 bg-coral-50 text-coral-700" : "border-border text-ink-soft"
          }`}
        >
          {t.label}
        </NavLink>
      ))}
    </div>
  );
}

export default function Account() {
  const { session, logout } = useApp();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/");
  }

  return (
    <div data-accent="coral">
      <SectionHeading title="Account & Subscription" />
      <SettingsTabs />

      <div className="grid sm:grid-cols-2 gap-5">
        <Card>
          <div className="flex items-center gap-2 mb-4">
            <User size={20} className="text-coral-600" />
            <h2 className="text-base font-semibold text-ink m-0">Profile</h2>
          </div>
          <div className="flex flex-col gap-3">
            <Field label="Name" value={session?.name ?? "-"} />
            <Field label="Email" value={session?.email ?? "-"} />
            <Field label="Role" value={session?.role ?? "-"} capitalize />
          </div>
        </Card>

        <Card>
          <div className="flex items-center gap-2 mb-4">
            <CreditCard size={20} className="text-coral-600" />
            <h2 className="text-base font-semibold text-ink m-0">Subscription</h2>
          </div>
          <div className="rounded-xl bg-coral-50 p-4 mb-4">
            <div className="flex items-center justify-between mb-1">
              <p className="font-semibold text-ink m-0">Community & Capstone Edition</p>
              <Pill>Active</Pill>
            </div>
            <p className="text-ink-soft text-sm m-0">All MVP features unlocked for families & educators</p>
          </div>
          <ul className="flex flex-col gap-2 mb-4 text-sm text-ink-soft">
            <li className="flex items-center gap-2"><Check size={14} className="text-sage-600" /> Personalized AI social stories</li>
            <li className="flex items-center gap-2"><Check size={14} className="text-sage-600" /> Full WebXR Classroom & Barbershop VR</li>
            <li className="flex items-center gap-2"><Check size={14} className="text-sage-600" /> ATEC tracking & Care Team journal</li>
          </ul>
          <Button variant="secondary" className="w-full" onClick={handleLogout}>
            <LogOut size={16} /> Sign out
          </Button>
        </Card>
      </div>
    </div>
  );
}

function Field({ label, value, capitalize }: { label: string; value: string; capitalize?: boolean }) {
  return (
    <div>
      <p className="text-ink-faint text-xs m-0 mb-1">{label}</p>
      <p className={`text-ink font-medium m-0 ${capitalize ? "capitalize" : ""}`}>{value}</p>
    </div>
  );
}
