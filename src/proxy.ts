import NextAuth from "next-auth";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { authConfig } from "@/lib/auth.config";

type AuthProxy = (request: NextRequest, event: NextFetchEvent) => Promise<Response> | Response;

let authProxy: AuthProxy | undefined;

function getAuthProxy() {
  if (!authProxy) {
    const { auth } = NextAuth(authConfig);
    authProxy = auth as unknown as AuthProxy;
  }

  return authProxy;
}

export async function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!process.env.AUTH_SECRET) {
    const { pathname } = request.nextUrl;
    if (pathname === "/" || pathname === "/login" || pathname === "/privacy" || pathname === "/terms") {
      return NextResponse.next();
    }

    if (pathname.startsWith("/api/")) {
      return NextResponse.json({ error: "Authentication is not configured" }, { status: 503 });
    }

    return NextResponse.redirect(new URL("/login", request.url));
  }

  return getAuthProxy()(request, event);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
