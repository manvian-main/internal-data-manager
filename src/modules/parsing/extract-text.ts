const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

export async function extractResumeText(bytes: Uint8Array, mimeType: string): Promise<string> {
  if (mimeType === "application/pdf") {
    const { extractText } = await import("unpdf");
    const extracted = await extractText(bytes, { mergePages: true });
    return extracted.text;
  }

  if (mimeType === DOCX_MIME) {
    const mammoth = await import("mammoth");
    const extracted = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return extracted.value;
  }

  throw new Error("This file type cannot be read");
}
