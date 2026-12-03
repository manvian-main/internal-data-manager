import { describe, expect, it } from "vitest";
import {
  decideAccess,
  displayNameFromProfile,
  normalizeEmail,
  parseEmailList,
  syncAllowlistedUsers,
} from "./access";

describe("normalizeEmail", () => {
  it("trims and lowercases without removing dots or plus tags", () => {
    expect(normalizeEmail("  Jane.Doe+team@Example.com ")).toBe("jane.doe+team@example.com");
  });

  it("rejects values that are not email addresses", () => {
    expect(normalizeEmail("not-an-email")).toBeNull();
    expect(normalizeEmail("")).toBeNull();
    expect(normalizeEmail(null)).toBeNull();
  });
});

describe("parseEmailList", () => {
  it("deduplicates valid addresses and drops invalid entries", () => {
    expect(parseEmailList(" A@example.com, bad, a@example.com , b@example.com ")).toEqual([
      "a@example.com",
      "b@example.com",
    ]);
  });
});

describe("decideAccess", () => {
  const allowed = ["recruiter@example.com", "admin@example.com"];

  it("fails closed when the allowlist is empty", () => {
    expect(
      decideAccess({
        email: "recruiter@example.com",
        allowedEmails: [],
        adminEmails: [],
      }),
    ).toEqual({ allowed: false, reason: "not_allowlisted" });
  });

  it("denies an address that is not allowlisted", () => {
    expect(
      decideAccess({
        email: "outsider@example.com",
        allowedEmails: allowed,
        adminEmails: [],
      }),
    ).toEqual({ allowed: false, reason: "not_allowlisted" });
  });

  it("denies a hosted-domain mismatch", () => {
    expect(
      decideAccess({
        email: "recruiter@gmail.com",
        allowedEmails: ["recruiter@gmail.com"],
        adminEmails: [],
        requiredHostedDomain: "company.com",
        profileHostedDomain: "gmail.com",
      }),
    ).toEqual({ allowed: false, reason: "hosted_domain" });
  });

  it("allows a matching workspace domain from the Google profile", () => {
    expect(
      decideAccess({
        email: "recruiter@company.com",
        allowedEmails: ["recruiter@company.com"],
        adminEmails: [],
        requiredHostedDomain: "company.com",
        profileHostedDomain: "company.com",
      }),
    ).toMatchObject({ allowed: true, role: "recruiter", provision: true });
  });

  it("denies an inactive user even when the email is allowlisted", () => {
    expect(
      decideAccess({
        email: "recruiter@example.com",
        allowedEmails: allowed,
        adminEmails: ["recruiter@example.com"],
        existingUser: { isActive: false, role: "admin" },
      }),
    ).toEqual({ allowed: false, reason: "inactive" });
  });

  it("keeps the stored role for an existing user", () => {
    expect(
      decideAccess({
        email: "recruiter@example.com",
        allowedEmails: allowed,
        adminEmails: ["recruiter@example.com"],
        existingUser: { isActive: true, role: "recruiter" },
      }),
    ).toEqual({ allowed: true, role: "recruiter", provision: false });
  });

  it("provisions a new admin only from the admin list", () => {
    expect(
      decideAccess({
        email: "admin@example.com",
        allowedEmails: allowed,
        adminEmails: ["admin@example.com"],
      }),
    ).toEqual({ allowed: true, role: "admin", provision: true });
  });
});

describe("syncAllowlistedUsers", () => {
  it("creates missing allowlisted users and leaves existing records unchanged", async () => {
    const stored = new Map<string, { email: string; role: string }>([
      ["admin@example.com", { email: "admin@example.com", role: "recruiter" }],
    ]);

    const result = await syncAllowlistedUsers({
      allowedEmails: ["admin@example.com", "new@example.com"],
      adminEmails: ["new@example.com"],
      findUser: async (email) => stored.get(email) ?? null,
      createUser: async (user) => {
        stored.set(user.email, user);
      },
    });

    expect(result).toEqual({
      created: ["new@example.com"],
      existing: ["admin@example.com"],
    });
    expect(stored.get("admin@example.com")?.role).toBe("recruiter");
    expect(stored.get("new@example.com")?.role).toBe("admin");
  });
});

describe("displayNameFromProfile", () => {
  it("falls back to the mailbox name when Google does not provide a name", () => {
    expect(displayNameFromProfile("  ", "ada.lovelace@example.com")).toBe("ada.lovelace");
    expect(displayNameFromProfile("Ada Lovelace", "ada.lovelace@example.com")).toBe("Ada Lovelace");
  });
});
