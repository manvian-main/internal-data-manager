import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const resumeSchema = new Schema(
  {
    candidateId: { type: Schema.Types.ObjectId, required: true, ref: "Candidate" },
    pendingUploadId: { type: Schema.Types.ObjectId, unique: true, sparse: true },
    storage: {
      provider: { type: String, required: true, enum: ["google_drive"] },
      storageAccountId: { type: Schema.Types.ObjectId, required: true },
      driveFileId: { type: String, required: true },
      driveFolderId: { type: String, required: true },
      originalFilename: { type: String, required: true },
      mimeType: { type: String, required: true },
      sizeBytes: { type: Number, required: true },
      sha256: { type: String, required: true },
    },
    version: { type: Number, required: true },
    isLatest: { type: Boolean, required: true },
    uploadStatus: {
      type: String,
      required: true,
      enum: ["uploaded", "available", "failed", "deleted"],
    },
    uploadedBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    uploadedAt: { type: Date, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false }, collection: "resumes" },
);

resumeSchema.index({ candidateId: 1, uploadedAt: -1 });
resumeSchema.index({ "storage.storageAccountId": 1, "storage.driveFileId": 1 });
resumeSchema.index({ "storage.sha256": 1 });

type ResumeDocument = InferSchemaType<typeof resumeSchema> & {
  _id: mongoose.Types.ObjectId;
};

export type ResumeRecord = {
  id: string;
  candidateId: string;
  storage: {
    provider: "google_drive";
    storageAccountId: string;
    driveFileId: string;
    driveFolderId: string;
    originalFilename: string;
    mimeType: string;
    sizeBytes: number;
    sha256: string;
  };
  version: number;
  isLatest: boolean;
  uploadStatus: "uploaded" | "available" | "failed" | "deleted";
  uploadedBy: string;
  uploadedAt: Date;
};

export const ResumeModel: Model<ResumeDocument> =
  mongoose.models.Resume ?? mongoose.model<ResumeDocument>("Resume", resumeSchema);

export function toResumeRecord(resume: ResumeDocument): ResumeRecord {
  const storage = resume.storage;
  if (!storage) {
    throw new Error("Resume storage is missing");
  }

  return {
    id: resume._id.toString(),
    candidateId: resume.candidateId.toString(),
    storage: {
      provider: "google_drive",
      storageAccountId: storage.storageAccountId.toString(),
      driveFileId: storage.driveFileId,
      driveFolderId: storage.driveFolderId,
      originalFilename: storage.originalFilename,
      mimeType: storage.mimeType,
      sizeBytes: storage.sizeBytes,
      sha256: storage.sha256,
    },
    version: resume.version,
    isLatest: resume.isLatest,
    uploadStatus: resume.uploadStatus,
    uploadedBy: resume.uploadedBy.toString(),
    uploadedAt: resume.uploadedAt,
  };
}
