import type { NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";

const hostedDomain = process.env.AUTH_GOOGLE_HOSTED_DOMAIN?.trim();

export const authConfig = {
  trustHost: true,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    Google({
      authorization: {
        params: hostedDomain ? { hd: hostedDomain } : {},
      },
    }),
  ],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;

      if (
        pathname.startsWith("/api/auth") ||
        pathname === "/" ||
        pathname === "/login" ||
        pathname === "/privacy" ||
        pathname === "/terms"
      ) {
        return true;
      }

      if (auth?.user) {
        return true;
      }

      if (pathname.startsWith("/api/")) {
        return Response.json({ error: "Authentication required" }, { status: 401 });
      }

      return false;
    },
  },
} satisfies NextAuthConfig;
