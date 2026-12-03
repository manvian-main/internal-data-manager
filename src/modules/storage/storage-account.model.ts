import mongoose, { type InferSchemaType, type Model, Schema } from "mongoose";
import type { StorageAccountStatus } from "@/modules/storage/account-selection";

const storageAccountSchema = new Schema(
  {
    provider: { type: String, required: true, enum: ["google_drive"], default: "google_drive" },
    displayName: { type: String, required: true, trim: true },
    googleAccountEmail: { type: String, required: true, unique: true, lowercase: true, trim: true },
    googleSubjectId: { type: String },
    rootFolderId: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: ["active", "paused", "reauth_required", "disabled"],
    },
    priority: { type: Number, required: true, default: 1 },
    selectionWeight: { type: Number },
    encryptedRefreshToken: { type: String, required: true },
    encryptionKeyVersion: { type: String, required: true },
    capacityBytes: { type: Number },
    usedBytes: { type: Number },
    reservedHeadroomBytes: { type: Number },
    lastQuotaCheckAt: { type: Date },
    lastHealthCheckAt: { type: Date },
    lastUploadAt: { type: Date },
  },
  { timestamps: true, collection: "storageAccounts" },
);

type StorageAccountDocument = InferSchemaType<typeof storageAccountSchema> & {
  _id: mongoose.Types.ObjectId;
};

export type StorageAccountSummary = {
  id: string;
  provider: "google_drive";
  displayName: string;
  googleAccountEmail: string;
  googleSubjectId?: string;
  rootFolderId: string;
  status: StorageAccountStatus;
  priority: number;
  capacityBytes?: number;
  usedBytes?: number;
  reservedHeadroomBytes?: number;
  lastQuotaCheckAt?: Date;
  lastHealthCheckAt?: Date;
  lastUploadAt?: Date;
  encryptionKeyVersion: string;
};

export type StorageAccountSecret = StorageAccountSummary & {
  encryptedRefreshToken: string;
};

export const StorageAccountModel: Model<StorageAccountDocument> =
  mongoose.models.StorageAccount ??
  mongoose.model<StorageAccountDocument>("StorageAccount", storageAccountSchema);

export function toStorageAccountSummary(account: StorageAccountDocument): StorageAccountSummary {
  return {
    id: account._id.toString(),
    provider: "google_drive",
    displayName: account.displayName,
    googleAccountEmail: account.googleAccountEmail,
    googleSubjectId: account.googleSubjectId ?? undefined,
    rootFolderId: account.rootFolderId,
    status: account.status as StorageAccountStatus,
    priority: account.priority,
    capacityBytes: account.capacityBytes ?? undefined,
    usedBytes: account.usedBytes ?? undefined,
    reservedHeadroomBytes: account.reservedHeadroomBytes ?? undefined,
    lastQuotaCheckAt: account.lastQuotaCheckAt ?? undefined,
    lastHealthCheckAt: account.lastHealthCheckAt ?? undefined,
    lastUploadAt: account.lastUploadAt ?? undefined,
    encryptionKeyVersion: account.encryptionKeyVersion,
  };
}
