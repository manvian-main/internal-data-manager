import { NextResponse } from "next/server";
import { AuthorizationError } from "@/modules/auth/current-user";
import { CandidateServiceError } from "@/modules/candidates/candidate.service";
import { InteractionServiceError } from "@/modules/interactions/interaction.service";
import { UploadServiceError } from "@/modules/resumes/upload.service";
import { StorageReauthError } from "@/modules/storage/google-drive/google-drive.client";

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export function toApiError(error: unknown) {
  if (error instanceof AuthorizationError || error instanceof UploadServiceError) {
    return jsonError(error.status, error.message);
  }

  if (error instanceof InteractionServiceError) {
    return jsonError(error.status, error.message);
  }

  if (error instanceof CandidateServiceError) {
    return NextResponse.json(
      { error: error.message, code: error.code, errors: error.errors },
      { status: error.status },
    );
  }

  if (error instanceof StorageReauthError) {
    return jsonError(409, error.message);
  }

  if (error instanceof Error && error.message.startsWith("Drive storage is not configured")) {
    return jsonError(503, "Drive storage is not configured.");
  }

  return null;
}
