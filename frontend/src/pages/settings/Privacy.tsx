import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ShieldCheck, Lock, Trash2, Download, ChevronRight } from "lucide-react";
import { Card, LockRow, SectionHeading, TrustBadge } from "../../components/ui";
import { useApp } from "../../lib/store";
import { SettingsTabs } from "./Account";

export default function Privacy() {
  const { consentAccepted, deleteMyAccount, exportMyData } = useApp();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleDownloadData() {
    const data = await exportMyData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `umeed-data-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg("Your data export has been downloaded.");
  }

  async function handleConfirmDelete() {
    setDeleting(true);
    try {
      await deleteMyAccount();
      navigate("/");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div data-accent="trust">
      <SectionHeading title="Privacy & Security" subtitle="Manage your family's consent, data exports, and account security." />
      <SettingsTabs />

      <Card className="border-trust-100 mb-5">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <ShieldCheck size={28} className="text-trust-500" />
            <div>
              <p className="font-semibold text-ink m-0">Authentication & Data Protection</p>
              <p className="text-ink-faint text-sm m-0">
                JWT session auth & PBKDF2 password hashing active · Consent {consentAccepted ? "accepted" : "pending"}
              </p>
            </div>
          </div>
          <TrustBadge label="TEE Nitro Enclaves: Proposed Roadmap" />
        </div>
      </Card>

      <div className="grid sm:grid-cols-2 gap-4 mb-6">
        <LockRow>
          <strong className="text-ink">Authenticated access:</strong> API routes for child profiles, stories, uploads, and ATEC check-ins require a signed JWT bearer token.
        </LockRow>
        <LockRow>
          <strong className="text-ink">TEE roadmap:</strong> Hardware-isolated AWS Nitro Enclave processing is our proposed production privacy architecture (currently in development).
        </LockRow>
        <LockRow>
          <strong className="text-ink">Care team access:</strong> Only your authenticated account can access your child's profiles and progress records.
        </LockRow>
        <LockRow>
          <strong className="text-ink">No model training:</strong> Your child's likeness is never used to train shared or third-party models.
        </LockRow>
      </div>

      <Card className="mb-4">
        <h2 className="text-base font-semibold text-ink mb-3">Manage consent & export</h2>
        <button
          onClick={() => navigate("/onboarding/consent")}
          className="w-full flex items-center justify-between min-h-[44px] py-2 text-left border-b border-border last:border-0"
        >
          <span className="text-ink text-sm">Review consent for each child</span>
          <ChevronRight size={18} className="text-ink-faint" />
        </button>
        <button
          onClick={() => void handleDownloadData()}
          className="w-full flex items-center justify-between min-h-[44px] py-2 text-left"
        >
          <span className="text-ink text-sm flex items-center gap-2"><Download size={16} /> Download all my data</span>
          <ChevronRight size={18} className="text-ink-faint" />
        </button>
        {statusMsg && <p className="text-sm text-sage-700 mt-2 mb-0">{statusMsg}</p>}
      </Card>

      <Card className="border-coral-100">
        <h2 className="text-base font-semibold text-ink mb-2 flex items-center gap-2">
          <Trash2 size={18} className="text-coral-600" /> Delete data
        </h2>
        <p className="text-ink-soft text-sm mb-3">
          Permanently delete your account, child profiles, stories, and progress records. This cannot be undone.
        </p>
        {!confirmDelete ? (
          <button
            onClick={() => setConfirmDelete(true)}
            className="min-h-[44px] px-5 rounded-full border-2 border-coral-500 text-coral-600 font-semibold text-sm"
          >
            Delete all my data
          </button>
        ) : (
          <div className="flex items-center gap-3">
            <button
              onClick={() => void handleConfirmDelete()}
              disabled={deleting}
              className="min-h-[44px] px-5 rounded-full bg-coral-500 text-white font-semibold text-sm"
            >
              {deleting ? "Deleting..." : "Confirm permanent deletion"}
            </button>
            <button onClick={() => setConfirmDelete(false)} className="min-h-[44px] px-4 text-ink-soft text-sm font-medium">
              Cancel
            </button>
          </div>
        )}
      </Card>

      <p className="flex items-center gap-2 text-ink-faint text-xs mt-5">
        <Lock size={14} className="text-trust-500" /> This screen reflects the same protections shown during onboarding consent.
      </p>
    </div>
  );
}
