import { parsePhoneNumberFromString } from "libphonenumber-js";
import { isCandidateSource, isCandidateStatus, type CandidateSource, type CandidateStatus } from "@/modules/candidates/candidate-options";

const PLACEHOLDER = /^(n\/a|na|none|unknown|not specified|not provided|-|nil)$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type RegistrationPhone = {
  countryCode: string;
  nationalNumber: string;
  e164: string;
  isPrimary: boolean;
};

export type RegistrationEducation = {
  qualification: string;
  specialization?: string;
  institution?: string;
  graduationYear?: number;
  status: "completed" | "pursuing" | "not_specified";
};

export type RegistrationDraft = {
  fullName: string;
  normalizedName: string;
  emails: string[];
  phones: RegistrationPhone[];
  locationNotProvided: boolean;
  city?: string;
  pincode?: string;
  designationNotProvided: boolean;
  designation: string;
  experienceNotProvided: boolean;
  experienceYears: number | null;
  company?: string;
  previousCompanies: string[];
  skillsNotProvided: boolean;
  skills: string[];
  educationNotProvided: boolean;
  education: RegistrationEducation[];
  source: CandidateSource;
  status: CandidateStatus;
  notes?: string;
};

export type RegistrationInput = {
  fullName?: string;
  emails?: string[];
  phones?: string[];
  location?: string;
  locationNotProvided?: boolean;
  pincode?: string;
  designation?: string;
  designationNotProvided?: boolean;
  experienceYears?: number | null;
  experienceNotProvided?: boolean;
  company?: string;
  previousCompanies?: string[];
  skills?: string[];
  skillsNotProvided?: boolean;
  education?: Array<{
    qualification?: string;
    specialization?: string;
    institution?: string;
    graduationYear?: number;
  }>;
  educationNotProvided?: boolean;
  source?: string;
  status?: string;
  notes?: string;
};

export function validateRegistration(input: RegistrationInput): { ok: true; value: RegistrationDraft } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const fullName = cleanText(input.fullName);
  if (!fullName || PLACEHOLDER.test(fullName)) {
    errors.push("Full name is required.");
  }

  const emails = uniqueEmails(input.emails ?? []);
  if (input.emails?.some((email) => email.trim() && !normalizeCandidateEmail(email))) {
    errors.push("Enter a real email address.");
  }

  const phones: RegistrationPhone[] = [];
  for (const raw of input.phones ?? []) {
    if (!raw.trim()) {
      continue;
    }
    const phone = normalizeCandidatePhone(raw);
    if (!phone) {
      errors.push("Enter a real phone number.");
      break;
    }
    if (!phones.some((item) => item.e164 === phone.e164)) {
      phones.push({ ...phone, isPrimary: phones.length === 0 });
    }
  }

  if (emails.length === 0 && phones.length === 0) {
    errors.push("Add an email address or a phone number.");
  }

  const locationNotProvided = input.locationNotProvided === true;
  const city = cleanText(input.location);
  if (locationNotProvided && city) {
    errors.push("Clear the location, or unmark it as not provided.");
  } else if (!locationNotProvided && (!city || PLACEHOLDER.test(city))) {
    errors.push("Current location is required, or mark it as not provided.");
  }

  const pincode = input.pincode?.trim() ?? "";
  if (pincode && !/^\d{6}$/.test(pincode)) {
    errors.push("Pincode must be a 6-digit PIN when it is entered.");
  }

  const designationNotProvided = input.designationNotProvided === true;
  const designation = cleanText(input.designation);
  if (designationNotProvided && designation) {
    errors.push("Clear the designation, or unmark it as not provided.");
  } else if (!designationNotProvided && (!designation || PLACEHOLDER.test(designation))) {
    errors.push("Current designation is required, or mark it as not provided.");
  }

  const experienceNotProvided = input.experienceNotProvided === true;
  const experienceYears = input.experienceYears ?? null;
  if (experienceNotProvided && experienceYears != null) {
    errors.push("Clear the experience, or unmark it as not provided.");
  } else if (!experienceNotProvided && (experienceYears == null || !Number.isFinite(experienceYears) || experienceYears < 0 || experienceYears > 60)) {
    errors.push("Experience is required, or mark it as not provided.");
  }

  const company = cleanText(input.company);
  if (company && PLACEHOLDER.test(company)) {
    errors.push("Leave current company empty instead of using a placeholder.");
  }

  const previousCompanies = (input.previousCompanies ?? []).map(cleanText).filter((value) => value && !PLACEHOLDER.test(value));

  const skillsNotProvided = input.skillsNotProvided === true;
  const skills = uniqueSkills(input.skills ?? []);
  if (skillsNotProvided && skills.length > 0) {
    errors.push("Remove the skills, or unmark them as not provided.");
  } else if (!skillsNotProvided && skills.length === 0) {
    errors.push("Add at least one skill, or mark skills as not provided.");
  }

  const educationNotProvided = input.educationNotProvided === true;
  const education: RegistrationEducation[] = [];
  for (const entry of input.education ?? []) {
    const qualification = cleanText(entry.qualification);
    if (!qualification || PLACEHOLDER.test(qualification)) {
      continue;
    }
    const year = entry.graduationYear;
    education.push({
      qualification,
      specialization: cleanText(entry.specialization) || undefined,
      institution: cleanText(entry.institution) || undefined,
      graduationYear: year != null && year >= 1950 && year <= 2100 ? year : undefined,
      status: year != null ? "completed" : "not_specified",
    });
  }

  if (educationNotProvided && education.length > 0) {
    errors.push("Clear the education entries, or unmark education as not provided.");
  } else if (!educationNotProvided && education.length === 0) {
    errors.push("Add at least one qualification, or mark education as not provided.");
  }

  const source = input.source?.trim() ?? "";
  if (!isCandidateSource(source)) {
    errors.push("Choose where this candidate came from.");
  }

  const status = input.status?.trim() || "new";
  if (!isCandidateStatus(status)) {
    errors.push("Choose a valid candidate status.");
  }

  const notes = cleanText(input.notes);

  if (errors.length > 0 || !fullName || !isCandidateSource(source) || !isCandidateStatus(status)) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    value: {
      fullName,
      normalizedName: fullName.toLowerCase(),
      emails,
      phones,
      locationNotProvided,
      city: locationNotProvided ? undefined : city,
      pincode: pincode || undefined,
      designationNotProvided,
      designation: designationNotProvided ? "" : designation,
      experienceNotProvided,
      experienceYears: experienceNotProvided ? null : experienceYears,
      company: company || undefined,
      previousCompanies,
      skillsNotProvided,
      skills: skillsNotProvided ? [] : skills,
      educationNotProvided,
      education: educationNotProvided ? [] : education,
      source,
      status,
      notes: notes || undefined,
    },
  };
}

export function normalizeCandidateEmail(value: string) {
  const email = value.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email) || email.endsWith("@example.com") || email.startsWith("unknown@")) {
    return null;
  }
  return email;
}

export function normalizeCandidatePhone(value: string) {
  const parsed = parsePhoneNumberFromString(value.trim(), "IN");
  if (!parsed?.isValid()) {
    return null;
  }

  const nationalNumber = String(parsed.nationalNumber);
  if (/^(\d)\1{6,}$/.test(nationalNumber)) {
    return null;
  }

  return {
    countryCode: `+${parsed.countryCallingCode}`,
    nationalNumber,
    e164: parsed.number,
  };
}

function uniqueEmails(values: string[]) {
  const emails: string[] = [];
  for (const value of values) {
    const email = normalizeCandidateEmail(value);
    if (email && !emails.includes(email)) {
      emails.push(email);
    }
  }
  return emails;
}

function uniqueSkills(values: string[]) {
  const skills: string[] = [];
  const seen = new Set<string>();
  for (const value of values) {
    const skill = cleanText(value);
    const key = skill.toLowerCase();
    if (!skill || skill.length > 40 || PLACEHOLDER.test(skill) || seen.has(key)) {
      continue;
    }
    seen.add(key);
    skills.push(skill);
    if (skills.length === 40) {
      break;
    }
  }
  return skills;
}

function cleanText(value: string | undefined) {
  return value?.trim().replace(/\s+/g, " ") ?? "";
}
