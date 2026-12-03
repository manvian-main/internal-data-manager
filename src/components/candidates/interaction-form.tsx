"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

const TYPES = [
  { value: "phone_call", label: "Phone call" },
  { value: "email", label: "Email" },
  { value: "interview", label: "Interview" },
  { value: "message", label: "Message" },
  { value: "other", label: "Other" },
] as const;

export function InteractionForm({ candidateId }: { candidateId: string }) {
  const router = useRouter();
  const [type, setType] = useState<string>("phone_call");
  const [occurredAt, setOccurredAt] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");
  const [outcome, setOutcome] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setMessage(null);
    const response = await fetch(`/api/candidates/${candidateId}/interactions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type, occurredAt, subject, notes, outcome }),
    });
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    setSaving(false);
    if (!response.ok) {
      setMessage(body?.error ?? "The interaction could not be saved.");
      return;
    }
    setSubject("");
    setNotes("");
    setOutcome("");
    setOccurredAt("");
    router.refresh();
  }

  return (
    <form
      className="grid gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Type</span>
          <select value={type} onChange={(event) => setType(event.target.value)} className="h-9 rounded-lg border bg-background px-3">
            {TYPES.map((item) => (
              <option key={item.value} value={item.value}>{item.label}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">When</span>
          <input type="datetime-local" value={occurredAt} onChange={(event) => setOccurredAt(event.target.value)} className="h-9 rounded-lg border bg-background px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Subject</span>
          <input value={subject} onChange={(event) => setSubject(event.target.value)} className="h-9 rounded-lg border bg-background px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Outcome</span>
          <input value={outcome} onChange={(event) => setOutcome(event.target.value)} className="h-9 rounded-lg border bg-background px-3" />
        </label>
      </div>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Notes</span>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-20 rounded-lg border bg-background px-3 py-2" />
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Add interaction"}</Button>
        {message ? <p className="text-sm text-destructive">{message}</p> : null}
      </div>
    </form>
  );
}

export function RemoveInteraction({ interactionId }: { interactionId: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      className="text-xs text-muted-foreground"
      disabled={pending}
      onClick={() => {
        setPending(true);
        void fetch(`/api/interactions/${interactionId}`, { method: "DELETE" }).then(() => router.refresh());
      }}
    >
      Remove
    </button>
  );
}
