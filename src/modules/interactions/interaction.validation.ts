import { INTERACTION_TYPES, type InteractionType } from "@/modules/interactions/interaction.model";

export type InteractionInput = {
  type?: string;
  occurredAt?: string;
  subject?: string;
  notes?: string;
  outcome?: string;
};

export type InteractionDraft = {
  type: InteractionType;
  occurredAt: Date;
  subject?: string;
  notes: string;
  outcome?: string;
};

export function validateInteraction(input: InteractionInput): { ok: true; value: InteractionDraft } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const type = INTERACTION_TYPES.find((item) => item === input.type);
  if (!type) {
    errors.push("Choose an interaction type.");
  }

  const occurredAt = input.occurredAt ? new Date(input.occurredAt) : null;
  if (!occurredAt || Number.isNaN(occurredAt.getTime())) {
    errors.push("Enter the date and time of the interaction.");
  }

  const notes = input.notes?.trim().replace(/\s+/g, " ") ?? "";
  if (!notes || notes.length > 4000) {
    errors.push("Notes are required.");
  }

  const subject = input.subject?.trim().replace(/\s+/g, " ") ?? "";
  const outcome = input.outcome?.trim().replace(/\s+/g, " ") ?? "";
  if (subject.length > 120 || outcome.length > 200) {
    errors.push("Subject or outcome is too long.");
  }

  if (errors.length > 0 || !type || !occurredAt || Number.isNaN(occurredAt.getTime())) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      type,
      occurredAt,
      subject: subject || undefined,
      notes,
      outcome: outcome || undefined,
    },
  };
}
