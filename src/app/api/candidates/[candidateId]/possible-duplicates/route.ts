import { NextResponse } from "next/server";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { findStoredDuplicates } from "@/modules/candidates/candidate.service";

type RouteContext = { params: Promise<{ candidateId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireApiUser();
    const { candidateId } = await context.params;
    const matches = await findStoredDuplicates(candidateId);
    return NextResponse.json({ matches });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "Possible duplicates could not be checked.");
  }
}
