import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { registrationSchema } from "@/modules/candidates/candidate.schema";
import { parseCandidateListQuery } from "@/modules/candidates/candidate-query";
import { listCandidates, registerCandidate } from "@/modules/candidates/candidate.service";

export async function GET(request: Request) {
  try {
    await requireApiUser();
    const url = new URL(request.url);
    const result = await listCandidates(parseCandidateListQuery(url.searchParams));
    return NextResponse.json(result);
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "Candidates could not be loaded.");
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireApiUser();
    const body = registrationSchema.parse(await request.json());
    const result = await registerCandidate(user, body);
    return NextResponse.json(result, { status: result.alreadyRegistered ? 200 : 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The candidate details are incomplete.");
    }
    return toApiError(error) ?? jsonError(500, "The candidate could not be registered.");
  }
}
