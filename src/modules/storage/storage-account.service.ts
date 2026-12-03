import "server-only";
import { decodeEncryptionKey, encryptSecret } from "@/lib/encryption";
import { getEnv, getStorageEnv } from "@/lib/env";
import { getDriveProfile } from "@/modules/storage/google-drive/google-drive.client";
import {
  buildDriveAuthorizationUrl,
  exchangeAuthorizationCode,
  refreshAccessToken,
} from "@/modules/storage/google-drive/google-drive.oauth";
import {
  clearDriveAccessToken,
  googleDriveProvider,
  StorageReauthError,
} from "@/modules/storage/google-drive/google-drive.provider";
import { ensureFolder, ROOT_FOLDER_NAME } from "@/modules/storage/google-drive/google-drive.upload";
import { createOAuthState, readOAuthState } from "@/modules/storage/oauth-state";
import {
  findStorageAccountSecret,
  listStorageAccounts,
  updateStorageAccount,
  upsertStorageAccount,
} from "@/modules/storage/storage-account.repository";
import type { StorageAccountSummary } from "@/modules/storage/storage-account.model";
import type { UserRecord } from "@/modules/users/user.model";

export const DRIVE_OAUTH_STATE_COOKIE = "drive_oauth_state";

let configuredDriveAccount: Promise<StorageAccountSummary> | null = null;

export function clearConfiguredDriveAccount() {
  configuredDriveAccount = null;
}

export function ensureConfiguredDriveAccount(): Promise<StorageAccountSummary | null> {
  const refreshToken = getStorageEnv().GOOGLE_DRIVE_REFRESH_TOKEN.trim();
  if (!refreshToken) {
    return Promise.resolve(null);
  }

  if (!configuredDriveAccount) {
    configuredDriveAccount = activateServerDriveAccount(refreshToken).catch((error: unknown) => {
      configuredDriveAccount = null;
      throw error;
    });
  }

  return configuredDriveAccount;
}

async function activateServerDriveAccount(refreshToken: string): Promise<StorageAccountSummary> {
  const { accessToken } = await refreshAccessToken(refreshToken);
  const profile = await getDriveProfile(accessToken);
  if (!profile.email) {
    throw new Error("Google did not return an account email for the server Drive credential");
  }

  const rootFolderId = await ensureFolder(accessToken, ROOT_FOLDER_NAME);
  const env = getStorageEnv();
  const account = await upsertStorageAccount({
    googleAccountEmail: profile.email,
    googleSubjectId: profile.subjectId,
    displayName: profile.email,
    rootFolderId,
    encryptedRefreshToken: encryptSecret(refreshToken, decodeEncryptionKey(env.STORAGE_TOKEN_ENCRYPTION_KEY)),
    encryptionKeyVersion: env.STORAGE_TOKEN_ENCRYPTION_KEY_VERSION,
    capacityBytes: profile.capacityBytes,
    usedBytes: profile.usedBytes,
  });
  clearDriveAccessToken(account.id);

  const health = await runStorageHealthCheck(account.id);
  if (!health.ok) {
    throw new Error("The server Drive credential failed its health check");
  }

  return health.account;
}

export function beginStorageConnection(user: UserRecord): { url: string; state: string } {
  const state = createOAuthState(user.id, getEnv().AUTH_SECRET);
  return { url: buildDriveAuthorizationUrl(state), state };
}

export async function completeStorageConnection(input: {
  user: UserRecord;
  code?: string;
  state?: string;
  stateCookie?: string;
  oauthError?: string;
}): Promise<{ ok: true; account: StorageAccountSummary } | { ok: false; error: string }> {
  if (input.oauthError) {
    return { ok: false, error: "oauth_denied" };
  }

  const state = readOAuthState(input.state, getEnv().AUTH_SECRET);
  const cookieState = readOAuthState(input.stateCookie, getEnv().AUTH_SECRET);
  if (
    !input.code ||
    !input.state ||
    !input.stateCookie ||
    input.state !== input.stateCookie ||
    !state ||
    !cookieState ||
    state.userId !== input.user.id
  ) {
    return { ok: false, error: "state" };
  }

  try {
    const tokens = await exchangeAuthorizationCode(input.code);
    const profile = await getDriveProfile(tokens.accessToken);
    if (!profile.email) {
      return { ok: false, error: "drive_profile" };
    }

    const rootFolderId = await ensureFolder(tokens.accessToken, ROOT_FOLDER_NAME);
    const env = getStorageEnv();
    const account = await upsertStorageAccount({
      googleAccountEmail: profile.email,
      googleSubjectId: profile.subjectId,
      displayName: profile.email,
      rootFolderId,
      encryptedRefreshToken: encryptSecret(tokens.refreshToken, decodeEncryptionKey(env.STORAGE_TOKEN_ENCRYPTION_KEY)),
      encryptionKeyVersion: env.STORAGE_TOKEN_ENCRYPTION_KEY_VERSION,
      capacityBytes: profile.capacityBytes,
      usedBytes: profile.usedBytes,
    });
    clearDriveAccessToken(account.id);

    const health = await runStorageHealthCheck(account.id);
    if (!health.ok) {
      return { ok: false, error: "health_failed" };
    }

    return { ok: true, account: health.account };
  } catch (error) {
    if (error instanceof Error && error.message === "Google did not return a refresh token") {
      return { ok: false, error: "no_refresh_token" };
    }
    if (error instanceof StorageReauthError) {
      return { ok: false, error: "reauth" };
    }
    return { ok: false, error: "drive_error" };
  }
}

export async function runStorageHealthCheck(
  accountId: string,
): Promise<{ ok: true; account: StorageAccountSummary } | { ok: false; error: string }> {
  const existing = await findStorageAccountSecret(accountId);
  if (!existing || existing.status === "disabled") {
    return { ok: false, error: "not_found" };
  }

  try {
    const health = await googleDriveProvider.healthCheck(accountId);
    if (!health.ok) {
      await updateStorageAccount(accountId, { status: "paused", lastHealthCheckAt: new Date() });
      return { ok: false, error: "health_failed" };
    }

    const account = await updateStorageAccount(accountId, {
      status: "active",
      capacityBytes: health.quota?.capacityBytes,
      usedBytes: health.quota?.usedBytes,
      lastQuotaCheckAt: new Date(),
      lastHealthCheckAt: new Date(),
    });
    return account ? { ok: true, account } : { ok: false, error: "not_found" };
  } catch (error) {
    if (error instanceof StorageReauthError) {
      return { ok: false, error: "reauth" };
    }
    await updateStorageAccount(accountId, { status: "paused", lastHealthCheckAt: new Date() });
    return { ok: false, error: "health_failed" };
  }
}

export async function changeStorageAccountStatus(
  accountId: string,
  status: "paused" | "active" | "disabled",
): Promise<StorageAccountSummary | null> {
  const account = await findStorageAccountSecret(accountId);
  if (!account) {
    return null;
  }

  if (status === "active" && account.status !== "paused") {
    return null;
  }

  if (status === "paused" && account.status !== "active") {
    return null;
  }

  return updateStorageAccount(accountId, { status });
}

export async function listVisibleStorageAccounts() {
  return listStorageAccounts();
}
