import { NextResponse } from "next/server";
import { jsonError, toApiError } from "@/lib/api-error";
import { requireApiAdmin } from "@/modules/auth/current-user";
import { listVisibleStorageAccounts } from "@/modules/storage/storage-account.service";

export async function GET() {
  try {
    await requireApiAdmin();
    const accounts = await listVisibleStorageAccounts();
    return NextResponse.json({ accounts });
  } catch (error) {
    return toApiError(error) ?? jsonError(500, "Storage accounts could not be loaded.");
  }
}
