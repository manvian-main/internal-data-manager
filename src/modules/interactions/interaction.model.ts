import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

export const INTERACTION_TYPES = ["phone_call", "email", "interview", "message", "other"] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];

const interactionSchema = new Schema(
  {
    candidateId: { type: Schema.Types.ObjectId, required: true, ref: "Candidate" },
    type: { type: String, required: true, enum: INTERACTION_TYPES },
    occurredAt: { type: Date, required: true },
    subject: { type: String },
    notes: { type: String, required: true },
    outcome: { type: String },
    createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "interactions" },
);

interactionSchema.index({ candidateId: 1, occurredAt: -1 });

type InteractionDocument = InferSchemaType<typeof interactionSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export type InteractionRecord = {
  id: string;
  candidateId: string;
  type: InteractionType;
  occurredAt: Date;
  subject?: string;
  notes: string;
  outcome?: string;
  createdBy: string;
  createdAt: Date;
};

export const InteractionModel: Model<InteractionDocument> =
  mongoose.models.Interaction ?? mongoose.model<InteractionDocument>("Interaction", interactionSchema);

export function toInteractionRecord(interaction: InteractionDocument): InteractionRecord {
  return {
    id: interaction._id.toString(),
    candidateId: interaction.candidateId.toString(),
    type: interaction.type,
    occurredAt: interaction.occurredAt,
    subject: interaction.subject ?? undefined,
    notes: interaction.notes,
    outcome: interaction.outcome ?? undefined,
    createdBy: interaction.createdBy.toString(),
    createdAt: interaction.createdAt,
  };
}
