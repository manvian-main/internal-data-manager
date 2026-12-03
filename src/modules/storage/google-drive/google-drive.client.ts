import "server-only";

export class DriveRequestError extends Error {
  readonly status: number;
  readonly reason: string;

  constructor(status: number, reason: string) {
    super(`Drive request failed (${status})`);
    this.name = "DriveRequestError";
    this.status = status;
    this.reason = reason;
  }
}

export class StorageReauthError extends Error {
  constructor() {
    super("Drive account needs to be connected again");
    this.name = "StorageReauthError";
  }
}

export function isQuotaError(error: unknown) {
  return error instanceof DriveRequestError && error.reason === "storageQuotaExceeded";
}

type DriveErrorBody = {
  error?: {
    errors?: Array<{ reason?: string }>;
    status?: string;
    message?: string;
  };
};

export async function driveFetch(token: string, url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(url, { ...init, headers });

  if (response.ok) {
    return response;
  }

  let reason = "request_failed";
  try {
    const body = (await response.json()) as DriveErrorBody;
    reason = body.error?.errors?.[0]?.reason ?? body.error?.status ?? reason;
  } catch {
    reason = "request_failed";
  }

  throw new DriveRequestError(response.status, reason);
}

export type DriveProfile = {
  email?: string;
  subjectId?: string;
  capacityBytes?: number;
  usedBytes?: number;
};

export async function getDriveProfile(token: string): Promise<DriveProfile> {
  const response = await driveFetch(
    token,
    "https://www.googleapis.com/drive/v3/about?fields=user(emailAddress,permissionId),storageQuota(limit,usage)",
  );
  const body = (await response.json()) as {
    user?: { emailAddress?: string; permissionId?: string };
    storageQuota?: { limit?: string; usage?: string };
  };
  const limit = body.storageQuota?.limit ? Number(body.storageQuota.limit) : undefined;
  const usage = body.storageQuota?.usage ? Number(body.storageQuota.usage) : undefined;

  return {
    email: body.user?.emailAddress?.trim().toLowerCase(),
    subjectId: body.user?.permissionId,
    capacityBytes: Number.isFinite(limit) ? limit : undefined,
    usedBytes: Number.isFinite(usage) ? usage : undefined,
  };
}
