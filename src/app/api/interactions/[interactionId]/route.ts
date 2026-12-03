import { NextResponse } from "next/server";
import { ZodError, z } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiUser } from "@/modules/auth/current-user";
import { deleteInteraction, updateInteraction } from "@/modules/interactions/interaction.service";

const interactionSchema = z.object({
  type: z.string().optional(),
  occurredAt: z.string().optional(),
  subject: z.string().optional(),
  notes: z.string().optional(),
  outcome: z.string().optional(),
});

type RouteContext = { params: Promise<{ interactionId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { interactionId } = await context.params;
    const body = interactionSchema.parse(await request.json());
    const interaction = await updateInteraction(user, interactionId, body);
    return NextResponse.json({ interaction });
  } catch (error) {
    if (error instanceof ZodError) {
      return jsonError(400, "The interaction is incomplete.");
    }
    return toApiError(error) ?? jsonError(500, "The interaction could not be updated.");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const user = await requireApiUser();
    const { interactionId } = await context.params;
    await deleteInteraction(user, interactionId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The interaction could not be removed.");
  }
}
