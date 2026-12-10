import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Loader2, RefreshCw, RotateCcw, Server, X } from "lucide-react";
import { useApp } from "../lib/store";
import { normalizeBackendUrl } from "../lib/storyApi";

/**
 * Compact topbar pill in AppShell so the user can switch the active
 * backend / tunnel URL from any page without exposing raw host URLs in the header.
 */
export function BackendUrlPill() {
  const { backendUrl, setBackendUrl, resetBackendUrl, backendHealth, checkConnection } = useApp();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<string | null>(null);
  const inputValue = draft ?? backendUrl;
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onPointerDown);
    return () => document.removeEventListener("mousedown", onPointerDown);
  }, [open]);

  const isChecking = backendHealth.status === "checking";
  const isWaking = backendHealth.status === "waking";
  const isConnected = backendHealth.status === "connected";
  const isError = backendHealth.status === "error";

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const next = normalizeBackendUrl(inputValue);
    setDraft(null);
    if (next === backendUrl) {
      void checkConnection(next);
    } else {
      setBackendUrl(next);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title={isWaking ? "Server is waking from standby (30–60s)" : "Configure backend server URL"}
        className={`flex items-center gap-2 rounded-full border pl-2.5 pr-3 py-1.5 min-h-[36px] text-xs font-semibold transition-colors ${
          isConnected
            ? "bg-sage-50 border-sage-100 text-sage-600 hover:bg-sage-100/60"
            : isWaking
              ? "bg-yellow-50 border-yellow-200 text-yellow-700 hover:bg-yellow-100/60"
              : isError
                ? "bg-coral-50 border-coral-300 text-coral-700 hover:bg-coral-100/70"
                : "bg-cream-100 border-border text-ink-soft hover:bg-cream-200/70"
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            isChecking || isWaking
              ? "bg-yellow-500 animate-pulse"
              : isConnected
                ? "bg-sage-500"
                : isError
                  ? "bg-coral-500"
                  : "bg-ink-faint"
          }`}
        />
        <span className="hidden sm:inline">{isWaking ? "Waking server…" : "Story server"}</span>
        <span className="sm:hidden">{isWaking ? "Waking…" : "Server"}</span>
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-[310px] sm:w-[370px] rounded-2xl border border-border bg-paper shadow-xl p-4 z-30">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <Server size={16} className="text-coral-600" />
              <span className="text-sm font-semibold text-ink">Story Server URL</span>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close server URL settings"
              className="w-7 h-7 rounded-full flex items-center justify-center text-ink-faint hover:bg-cream-100"
            >
              <X size={15} />
            </button>
          </div>

          <p className="text-xs text-ink-soft m-0 mb-3">
            Update this whenever your backend or tunnel URL changes.
          </p>

          <form onSubmit={handleSave} className="flex flex-col gap-2.5">
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="https://api.umeed.app"
              aria-label="Backend server URL"
              spellCheck={false}
              className="w-full rounded-xl border border-border bg-cream/60 px-3 py-2 text-xs font-mono text-ink outline-none focus:border-coral-500 focus:bg-paper"
            />
            <div className="flex items-center justify-between gap-2">
              <button
                type="submit"
                disabled={isChecking}
                className="flex-1 min-h-[38px] px-3 rounded-full bg-coral-500 text-white text-xs font-semibold hover:brightness-95 inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {isChecking ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />}
                Save &amp; test
              </button>
              <button
                type="button"
                onClick={() => {
                  resetBackendUrl();
                  setDraft(null);
                }}
                className="min-h-[38px] px-3 rounded-full border border-border text-ink-soft hover:bg-cream-100 text-xs font-medium inline-flex items-center gap-1"
              >
                <RotateCcw size={13} /> Default
              </button>
            </div>
          </form>

          <div className="mt-3 pt-3 border-t border-border text-xs">
            {isConnected && backendHealth.data ? (
              <div className="flex flex-wrap items-center gap-2 text-sage-600 font-medium">
                <CheckCircle2 size={14} />
                <span>Reachable</span>
                <span className="text-ink-faint">·</span>
                <span>DB {backendHealth.data.database_configured ? "ok" : "off"}</span>
                <span className="text-ink-faint">·</span>
                <span>
                  Worker{" "}
                  {backendHealth.data.redis_connected
                    ? "Redis"
                    : backendHealth.data.queue_mode === "in-process"
                      ? "in-process"
                      : "off"}
                </span>
              </div>
            ) : isError ? (
              <p className="text-coral-700 m-0">{backendHealth.error}</p>
            ) : (
              <p className="text-ink-faint m-0">Checking connection…</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
