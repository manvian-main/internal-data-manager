import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { createInteraction, listInteractions } from "@/modules/interactions/interaction.service";

const interactionSchema = z.object({
  type: z.string().optional(),
  occurredAt: z.string().optional(),
  subject: z.string().optional(),
  notes: z.string().optional(),
  outcome: z.string().optional(),
});

type RouteContext = { params: Promise<{ candidateId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    await requireApiUser();
    const { candidateId } = await context.params;
    const interactions = await listInteractions(candidateId);
    return NextResponse.json({ interactions });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "Interactions could not be loaded.");
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { candidateId } = await context.params;
    const body = interactionSchema.parse(await request.json());
    const interaction = await createInteraction(user, candidateId, body);
    return NextResponse.json({ interaction }, { status: 201 });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The interaction is incomplete.");
    }
    return toApiError(error) ?? jsonError(500, "The interaction could not be saved.");
  }
}
