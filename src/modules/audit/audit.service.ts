import "server-only";
import mongoose from "mongoose";
import { AuditModel, toAuditRecord, type AuditRecord } from "@/modules/audit/audit.model";
import { connectToDatabase } from "@/lib/mongodb";

export async function recordAudit(input: {
  actorId: string;
  action: string;
  candidateId?: string;
  resumeId?: string;
  summary: string;
}) {
  await connectToDatabase();
  await AuditModel.create({
    actorId: input.actorId,
    action: input.action,
    candidateId: input.candidateId,
    resumeId: input.resumeId,
    summary: input.summary.slice(0, 300),
  });
}

export async function listCandidateAudit(candidateId: string): Promise<AuditRecord[]> {
  if (!mongoose.isValidObjectId(candidateId)) {
    return [];
  }
  await connectToDatabase();
  const events = await AuditModel.find({ candidateId }).sort({ createdAt: -1 }).limit(20).exec();
  return events.map(toAuditRecord);
}
