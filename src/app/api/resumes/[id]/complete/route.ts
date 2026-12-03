import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { completeUpload } from "@/modules/resumes/upload.service";

const completeSchema = z.object({
  driveFileId: z.string().trim().min(10).max(200),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = completeSchema.parse(await request.json());
    const upload = await completeUpload(user, id, body.driveFileId);
    return NextResponse.json({ upload });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The completed upload is missing a Drive file id.");
    }

    return toApiError(error) ?? jsonError(500, "The upload could not be completed.");
  }
}
