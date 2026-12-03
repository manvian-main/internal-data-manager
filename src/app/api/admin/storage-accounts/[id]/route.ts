import { NextResponse } from "next/server";
import { z } from "zod";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireAdmin, requireApiAdmin } from "@/modules/auth/current-user";
import { changeStorageAccountStatus } from "@/modules/storage/storage-account.service";
import { updateStorageAccount } from "@/modules/storage/storage-account.repository";

const patchSchema = z.object({
  status: z.enum(["active", "paused", "disabled"]).optional(),
  priority: z.number().int().positive().max(1000).optional(),
});

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  await requireAdmin();
  const { id } = await context.params;
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const status = intent === "pause" ? "paused" : intent === "resume" ? "active" : intent === "disable" ? "disabled" : null;

  if (!status) {
    return NextResponse.redirect(new URL("/settings/storage?error=invalid_status", request.url));
  }

  const account = await changeStorageAccountStatus(id, status);
  const query = account ? `notice=${status === "active" ? "resumed" : status}` : "error=invalid_status";
  return NextResponse.redirect(new URL(`/settings/storage?${query}`, request.url));
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const parsed = patchSchema.safeParse(await request.json());
    if (!parsed.success || (parsed.data.status == null && parsed.data.priority == null)) {
      return jsonError(400, "Provide a status or priority.");
    }

    let account = parsed.data.status
      ? await changeStorageAccountStatus(id, parsed.data.status)
      : null;
    if (parsed.data.status && !account) {
      return jsonError(409, "That status change is not allowed.");
    }

    if (parsed.data.priority != null) {
      account = await updateStorageAccount(id, { priority: parsed.data.priority });
    }

    if (!account) {
      return jsonError(404, "Storage account was not found.");
    }

    return NextResponse.json({ account });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The storage account could not be updated.");
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const account = await changeStorageAccountStatus(id, "disabled");
    if (!account) {
      return jsonError(404, "Storage account was not found.");
    }

    return NextResponse.json({ account });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The storage account could not be disabled.");
  }
}
