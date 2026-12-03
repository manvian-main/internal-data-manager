import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { duplicateSearchSchema } from "@/modules/candidates/candidate.schema";
import { findReviewDuplicates } from "@/modules/candidates/candidate.service";

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = duplicateSearchSchema.parse(await request.json());
    const matches = await findReviewDuplicates(user, body);
    return NextResponse.json({ matches });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The candidate details are incomplete.");
    }
    return toApiError(error) ?? jsonError(500, "Possible duplicates could not be checked.");
  }
}
