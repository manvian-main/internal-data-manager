import "server-only";
import mongoose from "mongoose";
import { getStorageEnv } from "@/lib/env";
import { connectToDatabase } from "@/lib/mongodb";
import { extractResumeText } from "@/modules/parsing/extract-text";
import { missingField, type ExtractionResult } from "@/modules/parsing/extraction";
import { parseResume } from "@/modules/parsing/parse-resume";
import { resumeSignatureMatches, safeDriveFileName, validateResumeFile } from "@/modules/resumes/file-policy";
import {
  PendingUploadModel,
  toPendingUploadRecord,
  type PendingUploadRecord,
} from "@/modules/resumes/pending-upload.model";
import { isQuotaError, StorageReauthError } from "@/modules/storage/google-drive/google-drive.client";
import { googleDriveProvider } from "@/modules/storage/google-drive/google-drive.provider";
import { increaseStorageUsage, findStorageAccountSecret, updateStorageAccount } from "@/modules/storage/storage-account.repository";
import { clearConfiguredDriveAccount, ensureConfiguredDriveAccount } from "@/modules/storage/storage-account.service";
import type { UserRecord } from "@/modules/users/user.model";

export class UploadServiceError extends Error {
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "UploadServiceError";
    this.status = status;
  }
}

const FINAL_STATUSES = new Set(["ready_for_review", "registered"]);

export async function createUploadSession(
  user: UserRecord,
  input: { fileName: string; mimeType: string; sizeBytes: number; origin: string },
): Promise<{ pendingUploadId: string; uploadUrl: string }> {
  const storageEnv = getStorageEnv();
  const decision = validateResumeFile({
    fileName: input.fileName,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    maxBytes: storageEnv.MAX_RESUME_FILE_SIZE_BYTES,
  });
  if (!decision.ok) {
    throw new UploadServiceError(400, decision.reason);
  }

  let selected: Awaited<ReturnType<typeof ensureConfiguredDriveAccount>>;
  try {
    selected = await ensureConfiguredDriveAccount();
  } catch (error) {
    throw toUploadError(error);
  }
  if (!selected) {
    throw new UploadServiceError(409, "Resume storage is not configured on the server.");
  }

  try {
    return await openSession(user, selected.id, decision.fileName, decision.mimeType, input.sizeBytes, input.origin);
  } catch (error) {
    if (!isQuotaError(error)) {
      throw toUploadError(error);
    }

    clearConfiguredDriveAccount();
    await updateStorageAccount(selected.id, { status: "paused" });
    throw new UploadServiceError(409, "The server Drive account is out of space.");
  }
}

async function openSession(
  user: UserRecord,
  accountId: string,
  fileName: string,
  mimeType: string,
  sizeBytes: number,
  origin: string,
) {
  const folderId = await googleDriveProvider.ensureResumeFolder(accountId);
  const pending = await PendingUploadModel.create({
    uploadedBy: user.id,
    storageAccountId: accountId,
    driveFolderId: folderId,
    originalFilename: fileName,
    mimeType,
    sizeBytes,
    status: "initiated",
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  try {
    const uploadUrl = await googleDriveProvider.createResumableUpload({
      accountId,
      parentId: folderId,
      fileName: safeDriveFileName(fileName, pending._id.toString()),
      mimeType,
      sizeBytes,
      origin,
    });
    pending.status = "uploading";
    await pending.save();
    return { pendingUploadId: pending._id.toString(), uploadUrl };
  } catch (error) {
    pending.status = "failed";
    await pending.save();
    throw error;
  }
}

export async function getPendingUpload(user: UserRecord, pendingUploadId: string) {
  const pending = await findOwnedPendingUpload(user, pendingUploadId);
  return describeUpload(pending);
}

export async function completeUpload(
  user: UserRecord,
  pendingUploadId: string,
  driveFileId: string,
): Promise<PendingUploadRecord> {
  if (!/^[A-Za-z0-9_-]{10,}$/.test(driveFileId)) {
    throw new UploadServiceError(400, "Drive file id is invalid.");
  }

  const pending = await findOwnedPendingUpload(user, pendingUploadId);
  if (FINAL_STATUSES.has(pending.status)) {
    return describeUpload(pending);
  }

  if (pending.status !== "uploading" && pending.status !== "initiated" && pending.status !== "uploaded" && pending.status !== "parsing") {
    throw new UploadServiceError(409, "This upload can no longer be completed.");
  }

  const accountId = pending.storageAccountId.toString();
  if (!pending.sha256) {
    const metadata = await googleDriveProvider.getFileMetadata(accountId, driveFileId);
    if (
      metadata.trashed ||
      !pending.driveFolderId ||
      !metadata.parents.includes(pending.driveFolderId) ||
      metadata.mimeType !== pending.mimeType ||
      (pending.sizeBytes != null && metadata.sizeBytes != null && metadata.sizeBytes !== pending.sizeBytes)
    ) {
      throw new UploadServiceError(400, "The uploaded file does not match this upload session.");
    }

    pending.driveFileId = metadata.id;
    pending.sha256 = await googleDriveProvider.hashFile(accountId, metadata.id);
    if (pending.sizeBytes) {
      await increaseStorageUsage(accountId, pending.sizeBytes);
    }
  }

  pending.status = "parsing";
  await pending.save();

  const downloaded = await googleDriveProvider.downloadFile(accountId, pending.driveFileId ?? driveFileId);
  const bytes = new Uint8Array(await downloaded.arrayBuffer());
  if (!resumeSignatureMatches(bytes, pending.mimeType)) {
    await googleDriveProvider.deleteFile(accountId, pending.driveFileId ?? driveFileId).catch(() => undefined);
    pending.status = "failed";
    pending.extractionStatus = "failed";
    await pending.save();
    throw new UploadServiceError(400, "The file is not a valid PDF or DOCX.");
  }

  try {
    const text = await extractResumeText(bytes, pending.mimeType);
    const parsed = parseResume(text);
    pending.extractionStatus = parsed.extractionStatus;
    pending.extractionResult = parsed.extractionResult;
  } catch {
    pending.extractionStatus = "failed";
    pending.extractionResult = emptyExtraction();
  }

  pending.status = "ready_for_review";
  pending.expiresAt = undefined;
  await pending.save();
  await PendingUploadModel.updateOne({ _id: pending._id }, { $unset: { expiresAt: "" } }).exec();
  return describeUpload(pending);
}

export async function savePendingSkills(user: UserRecord, pendingUploadId: string, skills: string[]) {
  const pending = await findOwnedPendingUpload(user, pendingUploadId);
  if (pending.status !== "ready_for_review") {
    throw new UploadServiceError(409, "Skills can be edited after the resume has been read.");
  }

  const saved: string[] = [];
  const seen = new Set<string>();
  for (const skill of skills) {
    const value = skill.trim().replace(/\s+/g, " ");
    const key = value.toLowerCase();
    if (!value || value.length > 40 || seen.has(key)) {
      continue;
    }
    seen.add(key);
    saved.push(value);
    if (saved.length === 40) {
      break;
    }
  }

  const extraction = (pending.extractionResult ?? {}) as ExtractionResult;
  pending.extractionResult = { ...extraction, skills: saved };
  pending.markModified("extractionResult");
  await pending.save();
  return saved;
}

export async function openPendingPreview(user: UserRecord, pendingUploadId: string) {
  const pending = await findOwnedPendingUpload(user, pendingUploadId);
  if (!pending.driveFileId) {
    throw new UploadServiceError(404, "The resume file is not available yet.");
  }

  const response = await googleDriveProvider.downloadFile(pending.storageAccountId.toString(), pending.driveFileId);
  return {
    response,
    mimeType: pending.mimeType,
    fileName: pending.originalFilename,
  };
}

async function describeUpload(pending: Awaited<ReturnType<typeof findOwnedPendingUpload>>) {
  const record = toPendingUploadRecord(pending);
  const account = await findStorageAccountSecret(record.storageAccountId);
  return {
    ...record,
    storageAccountEmail: account?.googleAccountEmail,
  };
}

function emptyExtraction(): ExtractionResult {
  return {
    fullName: missingField(),
    email: missingField(),
    phones: [],
    currentLocation: missingField(),
    pincode: missingField(),
    currentDesignation: missingField(),
    currentCompany: missingField(),
    skills: [],
    education: [],
    experienceYears: missingField(),
  };
}

async function findOwnedPendingUpload(user: UserRecord, pendingUploadId: string) {
  if (!mongoose.isValidObjectId(pendingUploadId)) {
    throw new UploadServiceError(404, "Upload was not found.");
  }

  await connectToDatabase();
  const pending = await PendingUploadModel.findById(pendingUploadId).exec();
  if (!pending) {
    throw new UploadServiceError(404, "Upload was not found.");
  }

  if (pending.uploadedBy.toString() !== user.id && user.role !== "admin") {
    throw new UploadServiceError(403, "You cannot access this upload.");
  }

  return pending;
}

function toUploadError(error: unknown) {
  if (error instanceof UploadServiceError) {
    return error;
  }

  if (error instanceof StorageReauthError) {
    return new UploadServiceError(409, "The server Drive credential was rejected. Replace GOOGLE_DRIVE_REFRESH_TOKEN on the host.");
  }

  const message = error instanceof Error ? error.message : "";
  if (/health check/i.test(message)) {
    return new UploadServiceError(502, "The server Drive credential could not be verified. Replace GOOGLE_DRIVE_REFRESH_TOKEN on the host.");
  }
  if (/access token|refresh token|Drive credential/i.test(message)) {
    return new UploadServiceError(502, "Google rejected the server Drive credential. Replace GOOGLE_DRIVE_REFRESH_TOKEN on the host.");
  }
  if (/Mongo|ServerSelection|ECONN|whitelist/i.test(message)) {
    return new UploadServiceError(503, "The candidate database could not be reached from the host.");
  }

  return new UploadServiceError(502, "Drive could not open an upload session.");
}
