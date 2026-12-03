import "server-only";
import mongoose from "mongoose";
import { connectToDatabase } from "@/lib/mongodb";
import { ResumeModel, toResumeRecord, type ResumeRecord } from "@/modules/resumes/resume.model";
import { googleDriveProvider } from "@/modules/storage/google-drive/google-drive.provider";

export async function findResume(resumeId: string): Promise<ResumeRecord | null> {
  if (!mongoose.isValidObjectId(resumeId)) {
    return null;
  }

  await connectToDatabase();
  const resume = await ResumeModel.findById(resumeId).exec();
  if (!resume || resume.uploadStatus === "deleted") {
    return null;
  }

  return toResumeRecord(resume);
}

export async function openResumeDownload(resumeId: string) {
  const resume = await findResume(resumeId);
  if (!resume) {
    return null;
  }

  const response = await googleDriveProvider.downloadFile(
    resume.storage.storageAccountId,
    resume.storage.driveFileId,
  );

  return {
    response,
    fileName: resume.storage.originalFilename,
    mimeType: resume.storage.mimeType,
    sizeBytes: resume.storage.sizeBytes,
    candidateId: resume.candidateId,
    resumeId: resume.id,
  };
}
