import "server-only";
import NextAuth, { type NextAuthResult } from "next-auth";
import type { Profile } from "next-auth";
import { authConfig } from "@/lib/auth.config";
import { inspectEnv } from "@/lib/env";
import { logger } from "@/lib/logger";
import {
  decideAccess,
  displayNameFromProfile,
  normalizeEmail,
  parseEmailList,
} from "@/modules/auth/access";
import { findUserByEmail, provisionUser, updateUserName } from "@/modules/users/user.repository";

function hostedDomainFromProfile(profile: Profile | undefined) {
  const hostedDomain = profile?.hd;
  return typeof hostedDomain === "string" ? hostedDomain : null;
}

let runtime: NextAuthResult | undefined;

function getAuth() {
  if (!process.env.AUTH_SECRET) {
    throw new Error("AUTH_SECRET is not configured");
  }

  if (!runtime) {
    runtime = NextAuth({
  ...authConfig,
  callbacks: {
    ...authConfig.callbacks,
    async signIn({ profile }) {
      try {
        const inspection = inspectEnv();
        if (!inspection.ok) {
          logger.error("sign-in denied", { reason: "environment" });
          return false;
        }

        const email = normalizeEmail(profile?.email);
        const existing = email ? await findUserByEmail(email) : null;
        const decision = decideAccess({
          email,
          allowedEmails: parseEmailList(inspection.env.AUTH_ALLOWED_EMAILS),
          adminEmails: parseEmailList(inspection.env.AUTH_ADMIN_EMAILS),
          requiredHostedDomain: inspection.env.AUTH_GOOGLE_HOSTED_DOMAIN || null,
          profileHostedDomain: hostedDomainFromProfile(profile),
          existingUser: existing,
        });

        if (!decision.allowed || !email) {
          logger.info("sign-in denied", {
            reason: decision.allowed ? "invalid_email" : decision.reason,
          });
          return false;
        }

        const name = displayNameFromProfile(profile?.name, email);
        if (decision.provision) {
          await provisionUser({ email, name, role: decision.role });
        } else if (existing && profile?.name?.trim() && existing.name !== name) {
          await updateUserName(existing.id, name);
        }

        return true;
      } catch (error) {
        logger.error("sign-in failed", {
          reason: "database",
          name: error instanceof Error ? error.name : "unknown",
        });
        return "/login?error=Database";
      }
    },
    async jwt({ token, account, profile }) {
      if (!account || !profile?.email) {
        return token;
      }

      const email = normalizeEmail(profile.email);
      if (!email) {
        return token;
      }

      const user = await findUserByEmail(email);
      if (!user?.isActive) {
        return token;
      }

      token.userId = user.id;
      token.role = user.role;
      token.email = user.email;
      token.name = user.name;
      return token;
    },
    async session({ session, token }) {
      if (!session.user) {
        return session;
      }

      session.user.id = typeof token.userId === "string" ? token.userId : "";
      session.user.role = token.role === "admin" ? "admin" : "recruiter";
      if (typeof token.email === "string") {
        session.user.email = token.email;
      }
      if (typeof token.name === "string") {
        session.user.name = token.name;
      }

      return session;
    },
  },
    });
  }

  return runtime;
}

function lazyMethod<K extends "auth" | "signIn" | "signOut">(key: K): NextAuthResult[K] {
  return ((...args: unknown[]) => {
    const method = getAuth()[key] as (...inner: unknown[]) => unknown;
    return method(...args);
  }) as unknown as NextAuthResult[K];
}

export const handlers: NextAuthResult["handlers"] = {
  GET: (request) => getAuth().handlers.GET(request),
  POST: (request) => getAuth().handlers.POST(request),
};

export const auth = lazyMethod("auth");
export const signIn = lazyMethod("signIn");
export const signOut = lazyMethod("signOut");
