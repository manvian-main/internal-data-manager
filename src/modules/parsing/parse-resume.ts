import { findPhoneNumbersInText } from "libphonenumber-js";
import {
  missingField,
  parsedField,
  type ExtractedEducation,
  type ExtractionResult,
  type ExtractionStatus,
} from "@/modules/parsing/extraction";

const headings = new Set([
  "resume",
  "curriculum vitae",
  "cv",
  "profile",
  "summary",
  "contact",
  "objective",
  "skills",
  "education",
  "experience",
  "work experience",
]);

const cities = [
  "Bengaluru",
  "Bangalore",
  "Hyderabad",
  "Chennai",
  "Mumbai",
  "Delhi",
  "Pune",
  "Kolkata",
  "Ahmedabad",
  "Jaipur",
  "Noida",
  "Gurugram",
  "Gurgaon",
  "Kochi",
  "Lucknow",
  "Indore",
  "Chandigarh",
  "London",
  "Singapore",
  "Dubai",
];

const designations = [
  "Senior Software Engineer",
  "Software Engineer",
  "Full Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "Talent Acquisition",
  "Product Manager",
  "Project Manager",
  "Data Analyst",
  "Business Analyst",
  "Sales Manager",
  "HR Manager",
  "Recruiter",
  "Consultant",
  "Designer",
  "Developer",
  "Accountant",
];

const skills: Array<{ name: string; aliases: string[] }> = [
  { name: "JavaScript", aliases: ["JavaScript", "JS", "ECMAScript"] },
  { name: "TypeScript", aliases: ["TypeScript", "TS"] },
  { name: "React", aliases: ["React.js", "ReactJS", "React"] },
  { name: "Node.js", aliases: ["Node.js", "NodeJS", "Node"] },
  { name: "PostgreSQL", aliases: ["PostgreSQL", "Postgres"] },
  { name: "C++", aliases: ["C++"] },
  { name: "C", aliases: ["C"] },
];

const degrees: Array<{ name: string; aliases: string[] }> = [
  { name: "B.Tech", aliases: ["Bachelor of Technology", "B.Tech", "BTech"] },
  { name: "B.E.", aliases: ["Bachelor of Engineering", "B.E.", "BE"] },
  { name: "M.Tech", aliases: ["M.Tech", "MTech"] },
  { name: "MBA", aliases: ["MBA"] },
  { name: "MCA", aliases: ["Master of Computer Applications", "MCA"] },
  { name: "BCA", aliases: ["BCA"] },
  { name: "B.Com", aliases: ["B.Com", "BCom"] },
  { name: "PhD", aliases: ["Ph.D", "PhD"] },
  { name: "Diploma", aliases: ["Diploma"] },
];

export function parseResume(text: string): { extractionStatus: ExtractionStatus; extractionResult: ExtractionResult } {
  const cleaned = text.replaceAll("\r", "").trim();
  const lines = cleaned
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const result = emptyResult();

  if (cleaned.length < 20) {
    return { extractionStatus: "no_text", extractionResult: result };
  }

  const email = findEmail(cleaned);
  if (email) {
    result.email = parsedField(email, 1, email);
  }

  const name = findName(lines, email);
  if (name) {
    result.fullName = parsedField(name.value, name.confidence, name.value);
  }

  result.phones = findPhones(cleaned);

  const location = findLocation(lines);
  if (location) {
    result.currentLocation = parsedField(location.value, 0.7, location.evidence);
  }

  const pincode = findPincode(lines);
  if (pincode) {
    result.pincode = parsedField(pincode.value, 0.8, pincode.evidence);
  }

  const designation = findDesignation(lines);
  if (designation) {
    result.currentDesignation = parsedField(designation.value, designation.confidence, designation.evidence);
    if (designation.company) {
      result.currentCompany = parsedField(designation.company, 0.6, designation.evidence);
    }
  }

  result.skills = findSkills(cleaned);
  result.education = findEducation(lines);

  const experience = findExperience(cleaned);
  if (experience != null) {
    result.experienceYears = parsedField(experience.value, experience.confidence, experience.evidence);
  }

  const foundContact = Boolean(email) || result.phones.length > 0 || Boolean(name);
  const foundAnything =
    foundContact ||
    Boolean(location) ||
    Boolean(pincode) ||
    Boolean(designation) ||
    result.skills.length > 0 ||
    result.education.length > 0;

  return {
    extractionStatus: foundContact ? "success" : foundAnything ? "partial" : "no_text",
    extractionResult: result,
  };
}

function emptyResult(): ExtractionResult {
  return {
    fullName: missingField(),
    email: missingField(),
    phones: [],
    currentLocation: missingField(),
    pincode: missingField(),
    currentDesignation: missingField(),
    currentCompany: missingField(),
    skills: [],
    education: [],
    experienceYears: missingField(),
  };
}

const nameStopWords = new Set([
  "about",
  "address",
  "administrator",
  "analyst",
  "architect",
  "assistant",
  "associate",
  "bachelor",
  "career",
  "certification",
  "certifications",
  "college",
  "commerce",
  "consultant",
  "contact",
  "coordinator",
  "curriculum",
  "declaration",
  "designer",
  "details",
  "developer",
  "diploma",
  "director",
  "education",
  "email",
  "engineer",
  "engineering",
  "executive",
  "experience",
  "fresher",
  "github",
  "information",
  "intern",
  "language",
  "languages",
  "lead",
  "linkedin",
  "manager",
  "master",
  "objective",
  "officer",
  "page",
  "personal",
  "phone",
  "portfolio",
  "professional",
  "profile",
  "programmer",
  "project",
  "projects",
  "recruiter",
  "resume",
  "school",
  "science",
  "skills",
  "specialist",
  "student",
  "summary",
  "technology",
  "university",
  "vitae",
  "work",
]);

function findName(lines: string[], email: string | null) {
  const emailHint = nameFromEmail(email);
  const emailLine = email ? lines.findIndex((line) => line.toLowerCase().includes(email)) : -1;
  const candidates: Array<{ value: string; index: number }> = [];

  lines.slice(0, 20).forEach((line, index) => {
    for (const segment of line.split(/[|•·]/)) {
      const value = segment.trim();
      if (isPersonName(value)) {
        candidates.push({ value, index });
      }
    }
  });

  const hinted = emailHint
    ? candidates.find((candidate) => normalizeName(candidate.value) === normalizeName(emailHint))
    : undefined;
  if (hinted) {
    return { value: hinted.value, confidence: 0.9 };
  }

  const aboveEmail = candidates.filter((candidate) => emailLine < 0 || candidate.index < emailLine);
  const pool = aboveEmail.length > 0 ? aboveEmail : candidates;
  const closest = [...pool].sort((left, right) => {
    const leftDistance = emailLine < 0 ? left.index : emailLine - left.index;
    const rightDistance = emailLine < 0 ? right.index : emailLine - right.index;
    return leftDistance - rightDistance || left.index - right.index;
  })[0];
  if (closest) {
    return { value: closest.value, confidence: 0.78 };
  }

  return emailHint ? { value: emailHint, confidence: 0.55 } : null;
}

function isPersonName(value: string) {
  if (value.length < 3 || value.length > 60 || /[@\d]|https?:|www\./i.test(value)) {
    return false;
  }
  if (headings.has(value.toLowerCase()) || cities.some((city) => city.toLowerCase() === value.toLowerCase())) {
    return false;
  }

  const words = value.split(/\s+/).filter(Boolean);
  if (words.length < 2 || words.length > 4) {
    return false;
  }
  if (!words.every((word) => /^[A-Za-z][A-Za-z.'-]*$/.test(word))) {
    return false;
  }
  if (words.some((word) => nameStopWords.has(word.toLowerCase().replace(/\.+$/, "")))) {
    return false;
  }

  return words.every((word) => word === word.toUpperCase() || word[0] === word[0]?.toUpperCase());
}

function nameFromEmail(email: string | null) {
  if (!email) {
    return null;
  }

  const ignored = new Set(["mail", "email", "info", "contact", "hr", "jobs", "resume", "admin"]);
  const parts = (email.split("@")[0] ?? "")
    .split(/[._-]+/)
    .filter((part) => /^[a-z]{2,}$/i.test(part) && !ignored.has(part.toLowerCase()));
  if (parts.length < 2 || parts.length > 4) {
    return null;
  }

  return parts.map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase()).join(" ");
}

function normalizeName(value: string) {
  return value.toLowerCase().replace(/[^a-z]+/g, " ").trim();
}

function findEmail(text: string) {
  const seen = new Set<string>();
  for (const match of text.matchAll(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi)) {
    const email = match[0].toLowerCase();
    if (!seen.has(email)) {
      seen.add(email);
      return email;
    }
  }

  return null;
}

function findPhones(text: string) {
  const found = findPhoneNumbersInText(text, "IN");
  const seen = new Set<string>();
  const phones = [];

  for (const entry of found) {
    const e164 = entry.number.number;
    if (seen.has(e164)) {
      continue;
    }
    seen.add(e164);
    phones.push({
      countryCode: `+${entry.number.countryCallingCode}`,
      nationalNumber: entry.number.nationalNumber,
      e164,
      source: "rule_parser" as const,
    });
    if (phones.length === 2) {
      break;
    }
  }

  return phones;
}

function findLocation(lines: string[]) {
  for (const line of lines) {
    const labeled = line.match(/^(?:current location|location|address)\s*[:\-]\s*(.+)$/i);
    if (labeled?.[1]) {
      return { value: labeled[1].trim(), evidence: line };
    }
  }

  const header = lines.slice(0, 40).join("\n");
  for (const city of cities) {
    const pattern = new RegExp(`(?<![A-Za-z])${escapeRegExp(city)}(?![A-Za-z])`, "i");
    const match = pattern.exec(header);
    if (match) {
      return { value: city, evidence: match[0] };
    }
  }

  return null;
}

function findPincode(lines: string[]) {
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    const previous = index > 0 ? lines[index - 1] ?? "" : "";
    const hasContext = /pin\s?code|pincode|postal|zip|\bpin\b|address|location/i.test(`${previous} ${line}`);
    if (!hasContext) {
      continue;
    }

    const match = line.match(/(?:^|\D)([1-9]\d{5})(?:\D|$)/);
    if (match?.[1]) {
      return { value: match[1], evidence: line };
    }
  }

  return null;
}

function findDesignation(lines: string[]) {
  for (const line of lines.slice(0, 30)) {
    const labeled = line.match(/^(?:designation|title|role|position)\s*[:\-]\s*(.+)$/i);
    if (labeled?.[1]) {
      return splitCompany(labeled[1].trim(), 0.84, line);
    }
  }

  for (const line of lines.slice(0, 20)) {
    if (headings.has(line.toLowerCase()) || line.length > 80) {
      continue;
    }
    for (const title of designations) {
      const pattern = new RegExp(`(?<![A-Za-z])${escapeRegExp(title)}(?![A-Za-z])`, "i");
      if (pattern.test(line)) {
        return splitCompany(line, 0.62, line);
      }
    }
  }

  return null;
}

function splitCompany(value: string, confidence: number, evidence: string) {
  const at = value.match(/^(.*?)\s+at\s+(.+)$/i);
  if (at?.[1] && at[2]) {
    return { value: at[1].trim(), company: at[2].trim(), confidence, evidence };
  }

  return { value, company: undefined, confidence, evidence };
}

function findSkills(text: string): string[] {
  const ranked = skills.flatMap((skill) =>
    skill.aliases.map((alias) => ({ name: skill.name, alias, length: alias.length })),
  );
  ranked.sort((left, right) => right.length - left.length);
  const occupied = new Array<boolean>(text.length).fill(false);
  const found = new Map<string, number>();

  for (const skill of ranked) {
    const pattern = skillPattern(skill.alias);
    for (const match of text.matchAll(pattern)) {
      const index = match.index ?? 0;
      const end = index + match[0].length;
      if (occupied.slice(index, end).some(Boolean)) {
        continue;
      }
      for (let cursor = index; cursor < end; cursor += 1) {
        occupied[cursor] = true;
      }
      if (!found.has(skill.name)) {
        found.set(skill.name, index);
      }
    }
  }

  return [...found.entries()]
    .sort((left, right) => left[1] - right[1])
    .map(([name]) => name);
}

function findEducation(lines: string[]): ExtractedEducation[] {
  const found: ExtractedEducation[] = [];
  const seen = new Set<string>();

  for (const line of lines) {
    const degree = degrees
      .flatMap((entry) => entry.aliases.map((alias) => ({ name: entry.name, alias })))
      .sort((left, right) => right.alias.length - left.alias.length)
      .find((entry) => skillPattern(entry.alias).test(line));
    if (!degree || seen.has(degree.name)) {
      continue;
    }

    seen.add(degree.name);
    const year = line.match(/\b(19|20)\d{2}\b/)?.[0];
    const institution = line
      .replace(skillPattern(degree.alias), "")
      .replace(/\b(19|20)\d{2}\b/, "")
      .replace(/^[\s,|:-]+|[\s,|:-]+$/g, "")
      .trim();
    found.push({
      qualification: degree.name,
      institution: institution || undefined,
      year,
      source: "rule_parser",
    });
  }

  return found;
}

function findExperience(text: string) {
  const labeled = text.match(/(\d+(?:\.\d+)?)\s*\+?\s*years?\b/i);
  if (labeled?.[1]) {
    const value = Number(labeled[1]);
    if (value > 0 && value <= 50) {
      return { value, confidence: 0.66, evidence: labeled[0] };
    }
  }

  const months = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
  const ranges = [...text.matchAll(new RegExp(`(${months})\\s+(20\\d{2})\\s*(?:-|–|to)\\s*(present|${months}\\s+20\\d{2})`, "gi"))];
  if (ranges.length !== 1) {
    return null;
  }

  const match = ranges[0];
  const start = new Date(`${match[1]} 1, ${match[2]}`);
  const endText = match[3] ?? "";
  const end = /^present$/i.test(endText) ? new Date() : new Date(`${endText} 1`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end < start) {
    return null;
  }

  const years = Math.round(((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24 * 365)) * 10) / 10;
  return years > 0 && years <= 50 ? { value: years, confidence: 0.5, evidence: match[0] } : null;
}

function skillPattern(alias: string) {
  const escaped = escapeRegExp(alias);
  if (alias.length === 1) {
    return new RegExp(`(?<![A-Za-z0-9+#])${escaped}(?![A-Za-z0-9+#])`, "gi");
  }

  return new RegExp(`(?<![A-Za-z0-9])${escaped}(?![A-Za-z0-9])`, "gi");
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
