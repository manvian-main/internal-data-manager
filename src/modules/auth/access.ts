export type UserRole = "admin" | "recruiter";

export type ExistingUserAccess = {
  isActive: boolean;
  role: UserRole;
};

export type SignInDecision =
  | {
      allowed: true;
      role: UserRole;
      provision: boolean;
    }
  | {
      allowed: false;
      reason: "invalid_email" | "hosted_domain" | "not_allowlisted" | "inactive";
    };

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  const email = value.trim().toLowerCase();
  if (!emailPattern.test(email)) {
    return null;
  }

  return email;
}

export function parseEmailList(value: string | null | undefined): string[] {
  if (!value) {
    return [];
  }

  const emails = new Set<string>();
  for (const part of value.split(",")) {
    const email = normalizeEmail(part);
    if (email) {
      emails.add(email);
    }
  }

  return [...emails];
}

export function displayNameFromProfile(
  name: string | null | undefined,
  email: string,
): string {
  const trimmed = name?.replace(/\s+/g, " ").trim();
  if (trimmed) {
    return trimmed;
  }

  const localPart = email.split("@")[0];
  return localPart || email;
}

function domainsMatch(left: string | null | undefined, right: string | null | undefined) {
  if (!left || !right) {
    return false;
  }

  return left.trim().toLowerCase() === right.trim().toLowerCase();
}

function emailDomain(email: string): string | null {
  const domain = email.split("@")[1];
  return domain || null;
}

export function decideAccess(input: {
  email: string | null | undefined;
  allowedEmails: readonly string[];
  adminEmails: readonly string[];
  requiredHostedDomain?: string | null;
  profileHostedDomain?: string | null;
  existingUser?: ExistingUserAccess | null;
}): SignInDecision {
  const email = normalizeEmail(input.email);
  if (!email) {
    return { allowed: false, reason: "invalid_email" };
  }

  const requiredDomain = input.requiredHostedDomain?.trim();
  if (requiredDomain) {
    const profileDomain = input.profileHostedDomain?.trim();
    const matchesProfile = domainsMatch(profileDomain, requiredDomain);
    const matchesEmail = domainsMatch(emailDomain(email), requiredDomain);
    if (!matchesProfile && !matchesEmail) {
      return { allowed: false, reason: "hosted_domain" };
    }
  }

  const allowed = new Set(input.allowedEmails.map((value) => normalizeEmail(value)).filter(Boolean));
  if (!allowed.has(email)) {
    return { allowed: false, reason: "not_allowlisted" };
  }

  if (input.existingUser && !input.existingUser.isActive) {
    return { allowed: false, reason: "inactive" };
  }

  if (input.existingUser) {
    return {
      allowed: true,
      role: input.existingUser.role,
      provision: false,
    };
  }

  const admins = new Set(input.adminEmails.map((value) => normalizeEmail(value)).filter(Boolean));
  return {
    allowed: true,
    role: admins.has(email) ? "admin" : "recruiter",
    provision: true,
  };
}

export type AllowlistSyncResult = {
  created: string[];
  existing: string[];
};

export async function syncAllowlistedUsers(input: {
  allowedEmails: readonly string[];
  adminEmails: readonly string[];
  findUser: (email: string) => Promise<{ email: string } | null>;
  createUser: (user: { email: string; name: string; role: UserRole }) => Promise<void>;
}): Promise<AllowlistSyncResult> {
  const created: string[] = [];
  const existing: string[] = [];

  for (const email of input.allowedEmails) {
    const normalized = normalizeEmail(email);
    if (!normalized) {
      continue;
    }

    const current = await input.findUser(normalized);
    if (current) {
      existing.push(normalized);
      continue;
    }

    const decision = decideAccess({
      email: normalized,
      allowedEmails: input.allowedEmails,
      adminEmails: input.adminEmails,
    });
    if (!decision.allowed) {
      continue;
    }

    await input.createUser({
      email: normalized,
      name: displayNameFromProfile(null, normalized),
      role: decision.role,
    });
    created.push(normalized);
  }

  return { created, existing };
}
