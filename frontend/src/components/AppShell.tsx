import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Library,
  Sparkles,
  Glasses,
  LineChart,
  Settings,
  LogOut,
  ChevronDown,
  ShieldCheck,
} from "lucide-react";
import { useState } from "react";
import { Mascot } from "./Mascot";
import { BackendUrlPill } from "./BackendUrlBar";
import { useApp } from "../lib/store";
import { CHILDREN } from "../mock/data";
import { ACCENT_BG_500 } from "../lib/accent";

const NAV = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/library", label: "Activity Library", icon: Library },
  { to: "/stories", label: "Stories", icon: Sparkles },
  { to: "/vr", label: "VR Training", icon: Glasses },
  { to: "/progress", label: "Progress & Care Team", icon: LineChart },
  { to: "/settings", label: "Settings", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { session, logout, activeChildId, setActiveChildId, childrenList } = useApp();
  const navigate = useNavigate();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const activeChild = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];

  return (
    <div className="min-h-screen bg-cream flex">
      {/* Sidebar */}
      <aside className="hidden md:flex w-64 shrink-0 flex-col bg-paper border-r border-border p-5 gap-6">
        <div className="flex items-center gap-2 px-2">
          <Mascot mood="happy" size={40} animate={false} />
          <span className="text-xl font-semibold text-ink">Umeed</span>
        </div>

        <nav className="flex flex-col gap-1">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium transition-colors min-h-[44px] ${
                  isActive ? "bg-coral-50 text-coral-700" : "text-ink-soft hover:bg-cream-100"
                }`
              }
            >
              <item.icon size={20} />
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="mt-auto flex flex-col gap-2">
          <div className="rounded-xl bg-cream-100 p-3">
            <p className="text-xs text-ink-faint m-0">Signed in as</p>
            <p className="text-sm font-semibold text-ink m-0 truncate">{session?.name ?? "Guest"}</p>
            <p className="text-xs text-ink-soft m-0 capitalize">{session?.role ?? ""}</p>
          </div>
          <button
            onClick={() => {
              logout();
              navigate("/login");
            }}
            className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-soft hover:bg-cream-100 min-h-[44px]"
          >
            <LogOut size={18} /> Log out
          </button>
        </div>
      </aside>

      {/* Main column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="flex items-center justify-between gap-4 border-b border-border bg-paper/80 backdrop-blur px-5 py-3 sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 md:hidden">
              <Mascot mood="happy" size={32} animate={false} />
              <span className="font-semibold">Umeed</span>
            </div>
            <div className="relative">
              <button
                onClick={() => setSwitcherOpen((o) => !o)}
                className="flex items-center gap-3 rounded-full border border-border bg-cream-100 pl-2 pr-4 py-1.5 min-h-[44px]"
              >
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-white ${ACCENT_BG_500[activeChild.avatarColor]}`}
                >
                  {activeChild.name[0]}
                </span>
                <span className="text-sm font-semibold text-ink">{activeChild.name}</span>
                <ChevronDown size={16} className="text-ink-faint" />
              </button>
              {switcherOpen && (
                <div className="absolute mt-2 w-64 rounded-2xl border border-border bg-paper shadow-lg p-2 z-20">
                  {childrenList.map((c) => (
                    <button
                      key={c.id}
                      onClick={() => {
                        setActiveChildId(c.id);
                        setSwitcherOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 rounded-xl px-3 py-2.5 text-left min-h-[44px] ${
                        c.id === activeChildId ? "bg-coral-50" : "hover:bg-cream-100"
                      }`}
                    >
                      <span className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-semibold text-white ${ACCENT_BG_500[c.avatarColor]}`}>
                        {c.name[0]}
                      </span>
                      <span>
                        <span className="block text-sm font-semibold text-ink">{c.name}</span>
                        <span className="block text-xs text-ink-faint">{c.focusArea}</span>
                      </span>
                    </button>
                  ))}
                  <NavLink
                    to="/dashboard/children"
                    onClick={() => setSwitcherOpen(false)}
                    className="block text-center text-sm font-medium text-coral-600 py-2 mt-1 border-t border-border"
                  >
                    Manage children
                  </NavLink>
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <BackendUrlPill />
            {/* Persistent, small, scoped trust signal - always blue, never dominant */}
            <NavLink
              to="/settings/privacy"
              title="Your data is encrypted and protected - view privacy details"
              className="flex items-center gap-1.5 rounded-full bg-trust-50 border border-trust-100 pl-3 pr-3.5 py-1.5 min-h-[36px] text-trust-700 hover:bg-trust-100/70 transition-colors shrink-0"
            >
              <ShieldCheck size={16} className="text-trust-500 shrink-0" />
              <span className="text-xs font-semibold hidden sm:inline">Data protected</span>
            </NavLink>
          </div>
        </header>

        <main className="flex-1 px-5 py-6 sm:px-8 sm:py-8 max-w-6xl w-full mx-auto">{children}</main>

        {/* Mobile bottom nav */}
        <nav className="md:hidden sticky bottom-0 bg-paper border-t border-border flex justify-around py-2">
          {NAV.slice(0, 5).map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex flex-col items-center gap-0.5 px-2 py-1.5 min-h-[44px] min-w-[44px] justify-center rounded-lg ${
                  isActive ? "text-coral-700" : "text-ink-faint"
                }`
              }
            >
              <item.icon size={20} />
              <span className="text-[10px]">{item.label.split(" ")[0]}</span>
            </NavLink>
          ))}
        </nav>
      </div>
    </div>
  );
}
