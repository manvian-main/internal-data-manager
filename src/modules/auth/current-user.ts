import "server-only";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { getEnv } from "@/lib/env";
import { parseEmailList } from "@/modules/auth/access";
import { findUserById } from "@/modules/users/user.repository";
import type { UserRecord } from "@/modules/users/user.model";

export async function requireCurrentUser(): Promise<UserRecord> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    redirect("/login");
  }

  const user = await findUserById(userId);
  const allowed = new Set(parseEmailList(getEnv().AUTH_ALLOWED_EMAILS));
  if (!user || !user.isActive || !allowed.has(user.email)) {
    redirect("/login?error=AccessDenied");
  }

  return user;
}

export class AuthorizationError extends Error {
  readonly status: 401 | 403;

  constructor(status: 401 | 403, message: string) {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
  }
}

export async function requireAdmin(): Promise<UserRecord> {
  const user = await requireCurrentUser();
  if (user.role !== "admin") {
    redirect("/dashboard");
  }

  return user;
}

export async function requireApiUser(): Promise<UserRecord> {
  const session = await auth();
  const userId = session?.user?.id;
  if (!userId) {
    throw new AuthorizationError(401, "Authentication required");
  }

  const user = await findUserById(userId);
  const allowed = new Set(parseEmailList(getEnv().AUTH_ALLOWED_EMAILS));
  if (!user || !user.isActive || !allowed.has(user.email)) {
    throw new AuthorizationError(403, "This account is not an active recruiter");
  }

  return user;
}

export async function requireApiAdmin(): Promise<UserRecord> {
  const user = await requireApiUser();
  if (user.role !== "admin") {
    throw new AuthorizationError(403, "Admin access is required");
  }

  return user;
}
