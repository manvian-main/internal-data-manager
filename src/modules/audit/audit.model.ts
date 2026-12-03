import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const auditSchema = new Schema(
  {
    actorId: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    action: { type: String, required: true },
    candidateId: { type: Schema.Types.ObjectId, ref: "Candidate" },
    resumeId: { type: Schema.Types.ObjectId, ref: "Resume" },
    summary: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "auditEvents" },
);

auditSchema.index({ candidateId: 1, createdAt: -1 });

type AuditDocument = InferSchemaType<typeof auditSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
};

export type AuditRecord = {
  id: string;
  actorId: string;
  action: string;
  candidateId?: string;
  resumeId?: string;
  summary: string;
  createdAt: Date;
};

export const AuditModel: Model<AuditDocument> =
  mongoose.models.AuditEvent ?? mongoose.model<AuditDocument>("AuditEvent", auditSchema);

export function toAuditRecord(event: AuditDocument): AuditRecord {
  return {
    id: event._id.toString(),
    actorId: event.actorId.toString(),
    action: event.action,
    candidateId: event.candidateId?.toString(),
    resumeId: event.resumeId?.toString(),
    summary: event.summary,
    createdAt: event.createdAt,
  };
}
