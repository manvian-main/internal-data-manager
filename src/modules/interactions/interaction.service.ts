import "server-only";
import mongoose from "mongoose";
import { recordAudit } from "@/modules/audit/audit.service";
import { CandidateModel } from "@/modules/candidates/candidate.model";
import { connectToDatabase } from "@/lib/mongodb";
import { InteractionModel, toInteractionRecord, type InteractionRecord } from "@/modules/interactions/interaction.model";
import { validateInteraction, type InteractionInput } from "@/modules/interactions/interaction.validation";
import type { UserRecord } from "@/modules/users/user.model";

export class InteractionServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "InteractionServiceError";
    this.status = status;
  }
}

export async function listInteractions(candidateId: string): Promise<InteractionRecord[]> {
  if (!mongoose.isValidObjectId(candidateId)) {
    return [];
  }
  await connectToDatabase();
  const interactions = await InteractionModel.find({ candidateId }).sort({ occurredAt: -1 }).exec();
  return interactions.map(toInteractionRecord);
}

export async function createInteraction(user: UserRecord, candidateId: string, input: InteractionInput) {
  const draft = parseInteraction(input);
  await requireCandidate(candidateId);
  const created = await InteractionModel.create({
    candidateId,
    type: draft.type,
    occurredAt: draft.occurredAt,
    subject: draft.subject,
    notes: draft.notes,
    outcome: draft.outcome,
    createdBy: user.id,
  });
  await recordAudit({
    actorId: user.id,
    action: "interaction.created",
    candidateId,
    summary: `Recorded a ${labelType(draft.type)}.`,
  });
  return toInteractionRecord(created);
}

export async function updateInteraction(user: UserRecord, interactionId: string, input: InteractionInput) {
  const existing = await requireInteraction(interactionId);
  if (existing.createdBy !== user.id && user.role !== "admin") {
    throw new InteractionServiceError(403, "You cannot edit this interaction.");
  }
  const draft = parseInteraction(input);
  const updated = await InteractionModel.findByIdAndUpdate(
    interactionId,
    { $set: { type: draft.type, occurredAt: draft.occurredAt, subject: draft.subject, notes: draft.notes, outcome: draft.outcome } },
    { returnDocument: "after" },
  ).exec();
  if (!updated) {
    throw new InteractionServiceError(404, "Interaction was not found.");
  }
  await recordAudit({
    actorId: user.id,
    action: "interaction.updated",
    candidateId: existing.candidateId,
    summary: `Updated a ${labelType(draft.type)}.`,
  });
  return toInteractionRecord(updated);
}

export async function deleteInteraction(user: UserRecord, interactionId: string) {
  if (user.role !== "admin") {
    throw new InteractionServiceError(403, "Admin access is required");
  }
  const existing = await requireInteraction(interactionId);
  await InteractionModel.deleteOne({ _id: interactionId }).exec();
  await recordAudit({
    actorId: user.id,
    action: "interaction.deleted",
    candidateId: existing.candidateId,
    summary: `Removed a ${labelType(existing.type)}.`,
  });
}

async function requireCandidate(candidateId: string) {
  if (!mongoose.isValidObjectId(candidateId)) {
    throw new InteractionServiceError(404, "Candidate was not found.");
  }
  await connectToDatabase();
  const candidate = await CandidateModel.exists({ _id: candidateId }).exec();
  if (!candidate) {
    throw new InteractionServiceError(404, "Candidate was not found.");
  }
}

async function requireInteraction(interactionId: string) {
  if (!mongoose.isValidObjectId(interactionId)) {
    throw new InteractionServiceError(404, "Interaction was not found.");
  }
  await connectToDatabase();
  const interaction = await InteractionModel.findById(interactionId).exec();
  if (!interaction) {
    throw new InteractionServiceError(404, "Interaction was not found.");
  }
  return toInteractionRecord(interaction);
}

function parseInteraction(input: InteractionInput) {
  const parsed = validateInteraction(input);
  if (!parsed.ok) {
    throw new InteractionServiceError(400, parsed.errors[0] ?? "The interaction is incomplete.");
  }
  return parsed.value;
}

function labelType(type: string) {
  return type.replaceAll("_", " ");
}
