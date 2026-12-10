import { useState } from "react";
import { Send } from "lucide-react";
import { Button, Card, SectionHeading } from "../../components/ui";
import { useApp } from "../../lib/store";
import { CARE_TEAM, CHILDREN, JOURNAL } from "../../mock/data";

export default function Messaging() {
  const { activeChildId, addMessage, childrenList, messages, token } = useApp();
  const child = childrenList.find((c) => c.id === activeChildId) ?? childrenList[0] ?? CHILDREN[0];
  const remoteEntries = messages
    .filter((m) => m.childId === activeChildId)
    .map((m) => ({
      id: m.id,
      author: m.senderName,
      role: m.senderRole,
      childId: m.childId,
      date: m.createdAt.slice(0, 10),
      message: m.body,
    }));
  const entries = token ? remoteEntries : (remoteEntries.length > 0 ? remoteEntries : JOURNAL.filter((j) => j.childId === activeChildId));
  const [draft, setDraft] = useState("");

  async function send() {
    if (!draft.trim()) return;
    await addMessage(activeChildId, draft.trim());
    setDraft("");
  }

  return (
    <div data-accent="coral">
      <SectionHeading title="Care team journal" subtitle={`Shared timeline between you and ${child.name}'s therapist.`} />

      <Card className="mb-4 bg-cream-100 border-none">
        <p className="text-sm text-ink-soft m-0">
          {token
            ? `Shared journal for ${child.name} — entries are saved securely to your account.`
            : `Care team: ${CARE_TEAM.map((t) => `${t.name} (${t.specialty})`).join(", ")}`}
        </p>
      </Card>

      {entries.length === 0 && (
        <Card className="mb-4 text-center py-6">
          <p className="text-ink-soft text-sm m-0">No journal notes yet for {child.name}. Add the first update below.</p>
        </Card>
      )}

      <div className="flex flex-col gap-3 mb-6">
        {entries.map((e) => (
          <Card key={e.id} className={e.role === "therapist" ? "border-sage-100" : "border-coral-100"}>
            <div className="flex items-center justify-between mb-1">
              <p className="font-semibold text-ink m-0 text-sm">
                {e.author} <span className="text-ink-faint font-normal capitalize">· {e.role}</span>
              </p>
              <span className="text-ink-faint text-xs">{e.date}</span>
            </div>
            <p className="text-ink-soft text-[15px] m-0">{e.message}</p>
          </Card>
        ))}
      </div>

      <Card>
        <p className="text-sm font-semibold text-ink mb-2">Add to the journal</p>
        <textarea
          value={draft}
          onChange={(ev) => setDraft(ev.target.value)}
          rows={3}
          placeholder="Share an update, ask a question…"
          className="w-full rounded-xl border border-border p-3 outline-none focus:border-coral-500 resize-none"
        />
        <Button className="mt-3" onClick={send} disabled={!draft.trim()}>
          <Send size={16} /> Send
        </Button>
      </Card>
    </div>
  );
}
