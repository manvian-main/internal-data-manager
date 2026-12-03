import { describe, expect, it } from "vitest";
import { validateRegistration } from "@/modules/candidates/candidate.validation";

const complete = {
  fullName: "Priya Sharma",
  emails: ["priya.sharma@company.com"],
  phones: [],
  location: "Bengaluru",
  designation: "Software Engineer",
  experienceYears: 3,
  skills: ["React"],
  education: [{ qualification: "B.E. Computer Science", institution: "Anna University", graduationYear: 2019 }],
  source: "linkedin",
};

describe("validateRegistration", () => {
  it("accepts an email without a phone", () => {
    const result = validateRegistration(complete);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.emails).toEqual(["priya.sharma@company.com"]);
      expect(result.value.normalizedName).toBe("priya sharma");
    }
  });

  it("accepts a phone without an email", () => {
    const result = validateRegistration({ ...complete, emails: [], phones: ["9876543210"] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.phones[0]?.e164).toBe("+919876543210");
      expect(result.value.phones[0]?.isPrimary).toBe(true);
    }
  });

  it("keeps dots and plus tags in the email", () => {
    const result = validateRegistration({ ...complete, emails: ["Priya.Sharma+team@Company.com"] });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.emails).toEqual(["priya.sharma+team@company.com"]);
    }
  });

  it("rejects a profile with neither email nor phone", () => {
    const result = validateRegistration({ ...complete, emails: [], phones: [] });
    expect(result.ok).toBe(false);
  });

  it("rejects placeholder names and dummy contact values", () => {
    expect(validateRegistration({ ...complete, fullName: "N/A" }).ok).toBe(false);
    expect(validateRegistration({ ...complete, emails: ["unknown@example.com"] }).ok).toBe(false);
    expect(validateRegistration({ ...complete, emails: [], phones: ["0000000000"] }).ok).toBe(false);
  });

  it("allows explicit not-provided states for fields the resume does not contain", () => {
    const result = validateRegistration({
      ...complete,
      location: "",
      locationNotProvided: true,
      designation: "",
      designationNotProvided: true,
      experienceYears: null,
      experienceNotProvided: true,
      skills: [],
      skillsNotProvided: true,
      education: [],
      educationNotProvided: true,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.locationNotProvided).toBe(true);
      expect(result.value.city).toBeUndefined();
      expect(result.value.skills).toEqual([]);
      expect(result.value.education).toEqual([]);
    }
  });

  it("requires a candidate source", () => {
    expect(validateRegistration({ ...complete, source: "" }).ok).toBe(false);
  });
});
