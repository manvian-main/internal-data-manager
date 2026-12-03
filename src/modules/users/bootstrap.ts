import "server-only";
import { getEnv } from "@/lib/env";
import { parseEmailList, syncAllowlistedUsers, type AllowlistSyncResult } from "@/modules/auth/access";
import { findUserByEmail, provisionUser } from "@/modules/users/user.repository";

export async function bootstrapUsers(): Promise<AllowlistSyncResult> {
  const env = getEnv();
  const allowedEmails = parseEmailList(env.AUTH_ALLOWED_EMAILS);
  const adminEmails = parseEmailList(env.AUTH_ADMIN_EMAILS);

  return syncAllowlistedUsers({
    allowedEmails,
    adminEmails,
    findUser: async (email) => findUserByEmail(email),
    createUser: async (user) => {
      await provisionUser(user);
    },
  });
}
