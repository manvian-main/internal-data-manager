import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { getPendingUpload, savePendingSkills } from "@/modules/resumes/upload.service";

const skillsSchema = z.object({
  skills: z.array(z.string()).max(40),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const upload = await getPendingUpload(user, id);
    return NextResponse.json({ upload });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The upload could not be loaded.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { id } = await context.params;
    const body = skillsSchema.parse(await request.json());
    const skills = await savePendingSkills(user, id, body.skills);
    return NextResponse.json({ skills });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "Skills must be a list of text values.");
    }

    return toApiError(error) ?? jsonError(500, "The skills could not be saved.");
  }
}
