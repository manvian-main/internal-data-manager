import "server-only";
import { driveFetch } from "@/modules/storage/google-drive/google-drive.client";

export const ROOT_FOLDER_NAME = "Resume Repository";

function escapeQueryValue(value: string) {
  return value.replaceAll("'", "\\'");
}

export async function ensureFolder(token: string, name: string, parentId?: string): Promise<string> {
  const parentClause = parentId
    ? ` and '${escapeQueryValue(parentId)}' in parents`
    : " and 'root' in parents";
  const query = `name = '${escapeQueryValue(name)}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false${parentClause}`;
  const searchUrl = new URL("https://www.googleapis.com/drive/v3/files");
  searchUrl.searchParams.set("q", query);
  searchUrl.searchParams.set("fields", "files(id,name)");
  searchUrl.searchParams.set("pageSize", "1");
  searchUrl.searchParams.set("spaces", "drive");

  const existing = await driveFetch(token, searchUrl.toString());
  const existingBody = (await existing.json()) as { files?: Array<{ id?: string }> };
  const existingId = existingBody.files?.[0]?.id;
  if (existingId) {
    return existingId;
  }

  const created = await driveFetch(token, "https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name,
      mimeType: "application/vnd.google-apps.folder",
      parents: parentId ? [parentId] : undefined,
    }),
  });
  const createdBody = (await created.json()) as { id?: string };
  if (!createdBody.id) {
    throw new Error("Drive did not create the storage folder");
  }

  return createdBody.id;
}

export async function ensureResumeFolder(token: string, rootFolderId: string, when = new Date()): Promise<string> {
  const resumes = await ensureFolder(token, "resumes", rootFolderId);
  const year = await ensureFolder(token, String(when.getUTCFullYear()), resumes);
  const month = String(when.getUTCMonth() + 1).padStart(2, "0");
  return ensureFolder(token, month, year);
}

export async function createResumableUploadSession(
  token: string,
  input: { name: string; parentId: string; mimeType: string; sizeBytes: number; origin: string },
): Promise<string> {
  const response = await driveFetch(
    token,
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json; charset=UTF-8",
        Origin: input.origin,
        "X-Upload-Content-Type": input.mimeType,
        "X-Upload-Content-Length": String(input.sizeBytes),
      },
      body: JSON.stringify({
        name: input.name,
        mimeType: input.mimeType,
        parents: [input.parentId],
      }),
    },
  );
  const sessionUrl = response.headers.get("location");
  if (!sessionUrl) {
    throw new Error("Drive did not open an upload session");
  }

  return sessionUrl;
}

export async function uploadSmallTextFile(
  token: string,
  input: { name: string; parentId: string; content: string },
): Promise<string> {
  const boundary = `resume-repository-${crypto.randomUUID()}`;
  const metadata = JSON.stringify({
    name: input.name,
    mimeType: "text/plain",
    parents: [input.parentId],
  });
  const body = [
    `--${boundary}`,
    "Content-Type: application/json; charset=UTF-8",
    "",
    metadata,
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "",
    input.content,
    `--${boundary}--`,
    "",
  ].join("\r\n");

  const response = await driveFetch(
    token,
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    {
      method: "POST",
      headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
      body,
    },
  );
  const payload = (await response.json()) as { id?: string };
  if (!payload.id) {
    throw new Error("Drive did not store the health-check file");
  }

  return payload.id;
}
