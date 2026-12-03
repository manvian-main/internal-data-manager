import "server-only";

export type StorageQuota = {
  capacityBytes?: number;
  usedBytes?: number;
};

export type StorageHealth = {
  ok: boolean;
  reason?: string;
  quota?: StorageQuota;
};

export interface StorageProvider {
  readonly id: "google_drive";
  ensureResumeFolder(accountId: string): Promise<string>;
  createResumableUpload(input: {
    accountId: string;
    parentId: string;
    fileName: string;
    mimeType: string;
    sizeBytes: number;
    origin: string;
  }): Promise<string>;
  getFileMetadata(accountId: string, fileId: string): Promise<{
    id: string;
    name: string;
    mimeType: string;
    sizeBytes?: number;
    parents: string[];
    trashed: boolean;
  }>;
  downloadFile(accountId: string, fileId: string): Promise<Response>;
  hashFile(accountId: string, fileId: string): Promise<string>;
  deleteFile(accountId: string, fileId: string): Promise<void>;
  healthCheck(accountId: string): Promise<StorageHealth>;
  readQuota(accountId: string): Promise<StorageQuota>;
}
