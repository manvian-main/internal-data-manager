import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { candidateFieldsSchema } from "@/modules/candidates/candidate.schema";
import { getCandidate, updateCandidate } from "@/modules/candidates/candidate.service";

type RouteContext = { params: Promise<{ candidateId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireApiUser();
    const { candidateId } = await context.params;
    const result = await getCandidate(candidateId);
    return NextResponse.json(result);
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The candidate could not be loaded.");
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { candidateId } = await context.params;
    const body = candidateFieldsSchema.parse(await request.json());
    const candidate = await updateCandidate(user, candidateId, body);
    return NextResponse.json({ candidate });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The candidate details are incomplete.");
    }
    return toApiError(error) ?? jsonError(500, "The candidate could not be updated.");
  }
}
