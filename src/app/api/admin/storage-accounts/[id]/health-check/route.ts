import { NextResponse } from "next/server";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireAdmin, requireApiAdmin } from "@/modules/auth/current-user";
import { runStorageHealthCheck } from "@/modules/storage/storage-account.service";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    return jsonHealthCheck(context);
  }

  await requireAdmin();
  const { id } = await context.params;
  const result = await runStorageHealthCheck(id);
  const query = result.ok ? "notice=health_ok" : `error=${encodeURIComponent(result.error)}`;
  return NextResponse.redirect(new URL(`/settings/storage?${query}`, request.url));
}

async function jsonHealthCheck(context: RouteContext) {
  try {
    await requireApiAdmin();
    const { id } = await context.params;
    const result = await runStorageHealthCheck(id);
    if (!result.ok) {
      return jsonError(result.error === "reauth" ? 409 : 422, result.error);
    }

    return NextResponse.json({ account: result.account });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "The health check could not be completed.");
  }
}
