import { describe, expect, it } from "vitest";
import { resumeSignatureMatches, safeDriveFileName, validateResumeFile } from "@/modules/resumes/file-policy";

const maxBytes = 10_485_760;
const docxMime = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

describe("validateResumeFile", () => {
  it("accepts pdf and docx, including a generic browser mime", () => {
    expect(validateResumeFile({ fileName: "Ada.pdf", mimeType: "application/pdf", sizeBytes: 20, maxBytes })).toEqual({
      ok: true,
      fileName: "Ada.pdf",
      mimeType: "application/pdf",
    });
    expect(
      validateResumeFile({ fileName: "Ada.docx", mimeType: "application/octet-stream", sizeBytes: 20, maxBytes }).ok,
    ).toBe(true);
  });

  it("rejects other types, empty files, and files over the limit", () => {
    expect(validateResumeFile({ fileName: "notes.txt", mimeType: "text/plain", sizeBytes: 20, maxBytes }).ok).toBe(false);
    expect(validateResumeFile({ fileName: "Ada.pdf", mimeType: "application/pdf", sizeBytes: 0, maxBytes }).ok).toBe(false);
    expect(
      validateResumeFile({ fileName: "Ada.pdf", mimeType: "application/pdf", sizeBytes: maxBytes + 1, maxBytes }).ok,
    ).toBe(false);
    expect(
      validateResumeFile({ fileName: "Ada.pdf", mimeType: docxMime, sizeBytes: 20, maxBytes }).ok,
    ).toBe(false);
  });
});

describe("safeDriveFileName", () => {
  it("strips paths and unsafe characters", () => {
    expect(safeDriveFileName("C:\\incoming\\Ada L..pdf", "pending-1")).toBe("pending-1__Ada_L..pdf");
  });
});

describe("resumeSignatureMatches", () => {
  it("accepts PDF and DOCX signatures and rejects a renamed text file", () => {
    const pdf = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const docx = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00]);
    const text = new TextEncoder().encode("not a resume");

    expect(resumeSignatureMatches(pdf, "application/pdf")).toBe(true);
    expect(
      resumeSignatureMatches(docx, "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
    ).toBe(true);
    expect(resumeSignatureMatches(text, "application/pdf")).toBe(false);
  });
});
