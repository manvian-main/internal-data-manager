import { describe, expect, it } from "vitest";
import { describeMatchReason, matchCandidate } from "@/modules/candidates/duplicate-match";

const incoming = {
  emails: ["priya.sharma@company.com"],
  phones: ["+919876543210"],
  normalizedName: "priya sharma",
  city: "Bengaluru",
  sha256: "abc",
};

describe("matchCandidate", () => {
  it("treats the same email or phone as a strong match and does not merge by itself", () => {
    const email = matchCandidate(incoming, {
      emails: ["priya.sharma@company.com"],
      phones: [],
      normalizedName: "priya sharma",
      city: "Chennai",
      sha256s: [],
    });
    expect(email?.strength).toBe("strong");
    expect(email?.reasons).toContain("same_email");
    expect(email?.reasons).toContain("same_name_and_contact");

    const phone = matchCandidate(
      { ...incoming, emails: [] },
      { emails: [], phones: ["+919876543210"], normalizedName: "a kumar", city: "Chennai", sha256s: [] },
    );
    expect(phone).toEqual({ reasons: ["same_phone"], strength: "strong" });
  });

  it("treats the same file hash as a strong match", () => {
    const match = matchCandidate(incoming, {
      emails: [],
      phones: [],
      normalizedName: "someone else",
      sha256s: ["abc"],
    });
    expect(match?.reasons).toEqual(["same_file"]);
    expect(match?.strength).toBe("strong");
  });

  it("keeps a shared name as a weak signal", () => {
    const match = matchCandidate(incoming, {
      emails: ["other@company.com"],
      phones: ["+919111111111"],
      normalizedName: "priya sharma",
      city: "Mumbai",
      sha256s: [],
    });
    expect(match).toEqual({ reasons: ["same_name"], strength: "weak" });
    expect(describeMatchReason("same_name")).toBe("Same name only");
  });

  it("returns nothing when none of the signals match", () => {
    expect(
      matchCandidate(incoming, {
        emails: ["other@company.com"],
        phones: [],
        normalizedName: "amit kumar",
        city: "Pune",
        sha256s: ["other"],
      }),
    ).toBeNull();
  });
});
