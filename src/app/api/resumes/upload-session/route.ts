import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { createUploadSession } from "@/modules/resumes/upload.service";

export const maxDuration = 60;

const uploadRequestSchema = z.object({
  fileName: z.string().trim().min(1).max(255),
  mimeType: z.string().trim().max(200),
  sizeBytes: z.number().int().positive(),
});

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const input = uploadRequestSchema.parse(await request.json());
    const origin = request.headers.get("origin");
    const allowedOrigin = process.env.APP_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
    if (!origin || (origin !== allowedOrigin && origin !== "http://localhost:3000")) {
      return jsonError(400, "The upload must start from this application.");
    }
    const session = await createUploadSession(user, { ...input, origin });
    return NextResponse.json(session);
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "Upload details are invalid.");
    }

    return toApiError(error) ?? jsonError(500, "The upload session could not be created.");
  }
}
