import { NextResponse } from "next/server";
import { requireAdmin } from "@/modules/auth/current-user";
import {
  beginStorageConnection,
  DRIVE_OAUTH_STATE_COOKIE,
} from "@/modules/storage/storage-account.service";

export async function POST(request: Request) {
  const user = await requireAdmin();

  try {
    const connection = beginStorageConnection(user);
    const response = NextResponse.redirect(connection.url);
    response.cookies.set(DRIVE_OAUTH_STATE_COOKIE, connection.state, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/api/admin/storage-accounts/callback",
      maxAge: 600,
    });
    return response;
  } catch (error) {
    const code =
      error instanceof Error && error.message.startsWith("Drive storage is not configured")
        ? "not_configured"
        : "drive_error";
    return NextResponse.redirect(new URL(`/settings/storage?error=${code}`, request.url));
  }
}
