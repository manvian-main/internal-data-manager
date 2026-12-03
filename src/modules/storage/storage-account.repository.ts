import "server-only";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import type { StorageAccountStatus } from "@/modules/storage/account-selection";
import {
  StorageAccountModel,
  toStorageAccountSummary,
  type StorageAccountSecret,
  type StorageAccountSummary,
} from "@/modules/storage/storage-account.model";

const DEFAULT_HEADROOM_BYTES = 512 * 1024 * 1024;

export async function listStorageAccounts(): Promise<StorageAccountSummary[]> {
  await connectToDatabase();
  const accounts = await StorageAccountModel.find().sort({ priority: 1, createdAt: 1 }).exec();
  return accounts.map(toStorageAccountSummary);
}

export async function findStorageAccountSecret(id: string): Promise<StorageAccountSecret | null> {
  if (!mongoose.isValidObjectId(id)) {
    return null;
  }

  await connectToDatabase();
  const account = await StorageAccountModel.findById(id).exec();
  if (!account) {
    return null;
  }

  return {
    ...toStorageAccountSummary(account),
    encryptedRefreshToken: account.encryptedRefreshToken,
  };
}

export async function upsertStorageAccount(input: {
  googleAccountEmail: string;
  googleSubjectId?: string;
  displayName: string;
  rootFolderId: string;
  encryptedRefreshToken: string;
  encryptionKeyVersion: string;
  capacityBytes?: number;
  usedBytes?: number;
}): Promise<StorageAccountSummary> {
  await connectToDatabase();
  const email = input.googleAccountEmail.trim().toLowerCase();
  const existingCount = await StorageAccountModel.countDocuments().exec();
  const account = await StorageAccountModel.findOneAndUpdate(
    { googleAccountEmail: email },
    {
      $set: {
        provider: "google_drive",
        displayName: input.displayName,
        googleSubjectId: input.googleSubjectId,
        rootFolderId: input.rootFolderId,
        encryptedRefreshToken: input.encryptedRefreshToken,
        encryptionKeyVersion: input.encryptionKeyVersion,
        capacityBytes: input.capacityBytes,
        usedBytes: input.usedBytes,
        status: "paused",
        lastQuotaCheckAt: input.capacityBytes == null ? undefined : new Date(),
      },
      $setOnInsert: {
        priority: existingCount + 1,
        reservedHeadroomBytes: DEFAULT_HEADROOM_BYTES,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  ).exec();

  if (!account) {
    throw new Error("Storage account could not be saved");
  }

  return toStorageAccountSummary(account);
}

export async function updateStorageAccount(
  id: string,
  update: {
    status?: StorageAccountStatus;
    priority?: number;
    capacityBytes?: number;
    usedBytes?: number;
    rootFolderId?: string;
    lastQuotaCheckAt?: Date;
    lastHealthCheckAt?: Date;
    lastUploadAt?: Date;
  },
): Promise<StorageAccountSummary | null> {
  if (!mongoose.isValidObjectId(id)) {
    return null;
  }

  await connectToDatabase();
  const account = await StorageAccountModel.findByIdAndUpdate(id, { $set: update }, { returnDocument: "after" }).exec();
  return account ? toStorageAccountSummary(account) : null;
}

export async function increaseStorageUsage(id: string, sizeBytes: number): Promise<void> {
  if (!mongoose.isValidObjectId(id)) {
    return;
  }

  await connectToDatabase();
  await StorageAccountModel.updateOne(
    { _id: id, usedBytes: { $gte: 0 } },
    { $inc: { usedBytes: sizeBytes }, $set: { lastUploadAt: new Date() } },
  ).exec();
  await StorageAccountModel.updateOne(
    { _id: id, usedBytes: { $exists: false } },
    { $set: { lastUploadAt: new Date() } },
  ).exec();
}
