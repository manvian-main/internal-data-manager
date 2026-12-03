import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { registrationSchema } from "@/modules/candidates/candidate.schema";
import { registerCandidate } from "@/modules/candidates/candidate.service";

type RouteContext = { params: Promise<{ candidateId: string }> };

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { candidateId } = await context.params;
    const body = registrationSchema.parse(await request.json());
    const result = await registerCandidate(user, { ...body, decision: "attach", candidateId });
    return NextResponse.json(result, { status: result.alreadyRegistered ? 200 : 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The candidate details are incomplete.");
    }
    return toApiError(error) ?? jsonError(500, "The resume could not be added.");
  }
}
