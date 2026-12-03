const mimeByExtension: Record<string, string> = {
  ".pdf": "application/pdf",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

export type ResumeFileDecision =
  | { ok: true; fileName: string; mimeType: string }
  | { ok: false; reason: string };

export function validateResumeFile(input: {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  maxBytes: number;
}): ResumeFileDecision {
  const fileName = input.fileName.split(/[/\\]/).pop()?.trim() ?? "";
  const extension = fileName.match(/\.[A-Za-z0-9]+$/)?.[0]?.toLowerCase() ?? "";
  const expectedMime = mimeByExtension[extension];

  if (!expectedMime) {
    return { ok: false, reason: "Upload a PDF or DOCX file." };
  }

  const declaredMime = input.mimeType.trim().toLowerCase();
  const mimeAllowed =
    declaredMime === expectedMime || declaredMime === "application/octet-stream" || declaredMime === "";
  if (!mimeAllowed) {
    return { ok: false, reason: "The file type does not match its extension." };
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    return { ok: false, reason: "The file is empty." };
  }

  if (input.sizeBytes > input.maxBytes) {
    return { ok: false, reason: "The file is larger than the configured upload limit." };
  }

  return { ok: true, fileName, mimeType: expectedMime };
}

export function safeDriveFileName(originalName: string, prefix: string): string {
  const base = originalName.split(/[/\\]/).pop() ?? "resume";
  const cleaned = base
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^\.+/, "")
    .slice(0, 120);

  return `${prefix}__${cleaned || "resume"}`;
}

const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export function resumeSignatureMatches(bytes: Uint8Array, mimeType: string): boolean {
  if (mimeType === "application/pdf") {
    return bytes.length >= 5 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  }

  if (mimeType === DOCX_MIME) {
    return bytes.length >= 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  }

  return false;
}
