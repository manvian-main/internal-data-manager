import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { requireAdmin } from "@/modules/auth/current-user";
import {
  completeStorageConnection,
  DRIVE_OAUTH_STATE_COOKIE,
} from "@/modules/storage/storage-account.service";

export async function GET(request: Request) {
  const user = await requireAdmin();
  const url = new URL(request.url);
  const stateCookie = (await cookies()).get(DRIVE_OAUTH_STATE_COOKIE)?.value;
  const result = await completeStorageConnection({
    user,
    code: url.searchParams.get("code") ?? undefined,
    state: url.searchParams.get("state") ?? undefined,
    stateCookie,
    oauthError: url.searchParams.get("error") ?? undefined,
  });

  const destination = result.ok
    ? "/settings/storage?notice=connected"
    : `/settings/storage?error=${encodeURIComponent(result.error)}`;
  const response = NextResponse.redirect(new URL(destination, request.url));
  response.cookies.set(DRIVE_OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/admin/storage-accounts/callback",
    maxAge: 0,
  });
  return response;
}
