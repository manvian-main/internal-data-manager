import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { ExtractionResult, ExtractionStatus } from "@/modules/parsing/extraction";

const pendingUploadSchema = new Schema(
  {
    uploadedBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    storageAccountId: { type: Schema.Types.ObjectId, required: true },
    driveFileId: { type: String },
    driveFolderId: { type: String },
    originalFilename: { type: String, required: true },
    mimeType: { type: String, required: true },
    sizeBytes: { type: Number },
    sha256: { type: String },
    status: {
      type: String,
      required: true,
      enum: ["initiated", "uploading", "uploaded", "parsing", "ready_for_review", "registered", "failed", "expired"],
    },
    extractionStatus: {
      type: String,
      enum: ["success", "partial", "no_text", "failed"],
    },
    extractionResult: { type: Schema.Types.Mixed },
    candidateId: { type: Schema.Types.ObjectId, ref: "Candidate" },
    registrationDecision: { type: String, enum: ["created", "attached"] },
    decidedBy: { type: Schema.Types.ObjectId, ref: "User" },
    expiresAt: { type: Date },
  },
  { timestamps: true, collection: "pendingUploads" },
);

pendingUploadSchema.index({ status: 1, createdAt: -1 });
pendingUploadSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

type PendingUploadDocument = InferSchemaType<typeof pendingUploadSchema> & {
  _id: mongoose.Types.ObjectId;
};

export type PendingUploadStatus = PendingUploadDocument["status"];

export type PendingUploadRecord = {
  id: string;
  uploadedBy: string;
  storageAccountId: string;
  driveFileId?: string;
  driveFolderId?: string;
  originalFilename: string;
  mimeType: string;
  sizeBytes?: number;
  sha256?: string;
  status: PendingUploadStatus;
  extractionStatus?: ExtractionStatus;
  extractionResult?: ExtractionResult;
  expiresAt?: Date;
};

export const PendingUploadModel: Model<PendingUploadDocument> =
  mongoose.models.PendingUpload ??
  mongoose.model<PendingUploadDocument>("PendingUpload", pendingUploadSchema);

export function toPendingUploadRecord(upload: PendingUploadDocument): PendingUploadRecord {
  return {
    id: upload._id.toString(),
    uploadedBy: upload.uploadedBy.toString(),
    storageAccountId: upload.storageAccountId.toString(),
    driveFileId: upload.driveFileId ?? undefined,
    driveFolderId: upload.driveFolderId ?? undefined,
    originalFilename: upload.originalFilename,
    mimeType: upload.mimeType,
    sizeBytes: upload.sizeBytes ?? undefined,
    sha256: upload.sha256 ?? undefined,
    status: upload.status,
    extractionStatus: (upload.extractionStatus as ExtractionStatus | null) ?? undefined,
    extractionResult: (upload.extractionResult as ExtractionResult | null) ?? undefined,
    expiresAt: upload.expiresAt ?? undefined,
  };
}
