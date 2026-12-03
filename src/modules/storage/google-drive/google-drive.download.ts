import "server-only";
import { createHash } from "node:crypto";
import { driveFetch } from "@/modules/storage/google-drive/google-drive.client";

export type DriveFileMetadata = {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number;
  parents: string[];
  trashed: boolean;
};

export async function getDriveFileMetadata(token: string, fileId: string): Promise<DriveFileMetadata> {
  const url = new URL(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`);
  url.searchParams.set("fields", "id,name,mimeType,size,parents,trashed");
  const response = await driveFetch(token, url.toString());
  const body = (await response.json()) as {
    id?: string;
    name?: string;
    mimeType?: string;
    size?: string;
    parents?: string[];
    trashed?: boolean;
  };

  if (!body.id || !body.name || !body.mimeType) {
    throw new Error("Drive file metadata is incomplete");
  }

  const sizeBytes = body.size == null ? undefined : Number(body.size);
  return {
    id: body.id,
    name: body.name,
    mimeType: body.mimeType,
    sizeBytes: Number.isFinite(sizeBytes) ? sizeBytes : undefined,
    parents: body.parents ?? [],
    trashed: body.trashed === true,
  };
}

export async function downloadDriveFile(token: string, fileId: string): Promise<Response> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`;
  return driveFetch(token, url);
}

export async function hashDriveFile(token: string, fileId: string): Promise<string> {
  const response = await downloadDriveFile(token, fileId);
  if (!response.body) {
    throw new Error("Drive file download was empty");
  }

  const hash = createHash("sha256");
  const reader = response.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    hash.update(value);
  }

  return hash.digest("hex");
}

export async function deleteDriveFile(token: string, fileId: string): Promise<void> {
  const url = `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`;
  const response = await fetch(url, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });

  if (response.status === 204 || response.status === 404) {
    return;
  }

  throw new Error(`Drive delete failed (${response.status})`);
}
