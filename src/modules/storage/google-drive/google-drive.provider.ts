import "server-only";
import { decodeEncryptionKey, decryptSecret } from "@/lib/encryption";
import { getStorageEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  findStorageAccountSecret,
  updateStorageAccount,
} from "@/modules/storage/storage-account.repository";
import {
  getDriveProfile,
  isQuotaError,
  StorageReauthError,
} from "@/modules/storage/google-drive/google-drive.client";
import {
  deleteDriveFile,
  downloadDriveFile,
  getDriveFileMetadata,
  hashDriveFile,
} from "@/modules/storage/google-drive/google-drive.download";
import { refreshAccessToken } from "@/modules/storage/google-drive/google-drive.oauth";
import {
  createResumableUploadSession,
  ensureFolder,
  ensureResumeFolder,
  uploadSmallTextFile,
} from "@/modules/storage/google-drive/google-drive.upload";
import type { StorageHealth, StorageProvider, StorageQuota } from "@/modules/storage/storage-provider";

const accessTokens = new Map<string, { token: string; expiresAt: number }>();

async function accessTokenFor(accountId: string): Promise<string> {
  const cached = accessTokens.get(accountId);
  if (cached && cached.expiresAt > Date.now() + 60_000) {
    return cached.token;
  }

  const account = await findStorageAccountSecret(accountId);
  if (!account) {
    throw new Error("Storage account was not found");
  }

  const env = getStorageEnv();
  if (account.encryptionKeyVersion !== env.STORAGE_TOKEN_ENCRYPTION_KEY_VERSION) {
    await updateStorageAccount(accountId, { status: "reauth_required" });
    throw new StorageReauthError();
  }

  let refreshToken: string;
  try {
    refreshToken = decryptSecret(
      account.encryptedRefreshToken,
      decodeEncryptionKey(env.STORAGE_TOKEN_ENCRYPTION_KEY),
    );
  } catch {
    await updateStorageAccount(accountId, { status: "reauth_required" });
    throw new StorageReauthError();
  }

  try {
    const refreshed = await refreshAccessToken(refreshToken);
    accessTokens.set(accountId, {
      token: refreshed.accessToken,
      expiresAt: Date.now() + refreshed.expiresIn * 1000,
    });
    return refreshed.accessToken;
  } catch (error) {
    if (error instanceof StorageReauthError) {
      accessTokens.delete(accountId);
      await updateStorageAccount(accountId, { status: "reauth_required" });
    }
    throw error;
  }
}

async function tokenAndRoot(accountId: string) {
  const account = await findStorageAccountSecret(accountId);
  if (!account) {
    throw new Error("Storage account was not found");
  }

  return {
    account,
    token: await accessTokenFor(accountId),
  };
}

export const googleDriveProvider: StorageProvider = {
  id: "google_drive",

  async ensureResumeFolder(accountId) {
    const { token, account } = await tokenAndRoot(accountId);
    return ensureResumeFolder(token, account.rootFolderId);
  },

  async createResumableUpload(input) {
    const token = await accessTokenFor(input.accountId);
    return createResumableUploadSession(token, {
      name: input.fileName,
      parentId: input.parentId,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      origin: input.origin,
    });
  },

  async getFileMetadata(accountId, fileId) {
    const token = await accessTokenFor(accountId);
    return getDriveFileMetadata(token, fileId);
  },

  async downloadFile(accountId, fileId) {
    const token = await accessTokenFor(accountId);
    return downloadDriveFile(token, fileId);
  },

  async hashFile(accountId, fileId) {
    const token = await accessTokenFor(accountId);
    return hashDriveFile(token, fileId);
  },

  async deleteFile(accountId, fileId) {
    const token = await accessTokenFor(accountId);
    await deleteDriveFile(token, fileId);
  },

  async readQuota(accountId) {
    const token = await accessTokenFor(accountId);
    const profile = await getDriveProfile(token);
    return {
      capacityBytes: profile.capacityBytes,
      usedBytes: profile.usedBytes,
    };
  },

  async healthCheck(accountId): Promise<StorageHealth> {
    try {
      const { token, account } = await tokenAndRoot(accountId);
      const healthFolderId = await ensureFolder(token, "_health", account.rootFolderId);
      const fileId = await uploadSmallTextFile(token, {
        name: `health-${Date.now()}.txt`,
        parentId: healthFolderId,
        content: "ok",
      });
      let deleteFailed = false;

      try {
        const downloaded = await downloadDriveFile(token, fileId);
        const text = (await downloaded.text()).trim();
        if (text !== "ok") {
          return { ok: false, reason: "The health-check file could not be read back." };
        }
      } finally {
        try {
          await deleteDriveFile(token, fileId);
        } catch {
          deleteFailed = true;
        }
      }

      if (deleteFailed) {
        return { ok: false, reason: "The health-check file could not be deleted." };
      }

      const profile = await getDriveProfile(token);
      const quota: StorageQuota = {
        capacityBytes: profile.capacityBytes,
        usedBytes: profile.usedBytes,
      };
      return { ok: true, quota };
    } catch (error) {
      if (error instanceof StorageReauthError) {
        throw error;
      }

      logger.error("storage health check failed", {
        reason: error instanceof Error ? error.name : "unknown",
      });
      return { ok: false, reason: "Drive health check failed." };
    }
  },
};

export function clearDriveAccessToken(accountId: string) {
  accessTokens.delete(accountId);
}

export function rememberDriveAccessToken(accountId: string, accessToken: string, expiresIn: number) {
  accessTokens.set(accountId, {
    token: accessToken,
    expiresAt: Date.now() + expiresIn * 1000,
  });
}

export { StorageReauthError, isQuotaError, getDriveProfile, ensureFolder };
