import { isCandidateSource, isCandidateStatus, type CandidateSource, type CandidateStatus } from "@/modules/candidates/candidate-options";

export type SkillMode = "all" | "any";
export type CandidateSortBy = "createdAt" | "fullName" | "experience";
export type SortOrder = "asc" | "desc";

export type CandidateListQuery = {
  q: string;
  designation: string;
  skills: string[];
  skillMode: SkillMode;
  minExperience?: number;
  maxExperience?: number;
  city: string;
  state: string;
  country: string;
  education: string;
  institution: string;
  graduationYear?: number;
  company: string;
  previousCompany: string;
  pincode: string;
  source?: CandidateSource;
  status?: CandidateStatus;
  createdBy: string;
  createdFrom?: string;
  createdTo?: string;
  page: number;
  limit: number;
  sortBy: CandidateSortBy;
  sortOrder: SortOrder;
};

type QuerySource = URLSearchParams | Record<string, string | string[] | undefined>;

const SORT_FIELDS = {
  createdAt: "createdAt",
  fullName: "normalizedName",
  experience: "professional.totalExperienceYears",
} as const;

export function parseCandidateListQuery(source: QuerySource): CandidateListQuery {
  const read = (name: string) => readParam(source, name);
  const minExperience = readNumber(read("minExperience"));
  const maxExperience = readNumber(read("maxExperience"));
  const graduationYear = readNumber(read("graduationYear"));
  const sourceValue = read("source");
  const statusValue = read("status");
  const sortBy = read("sortBy");
  const sortOrder = read("sortOrder");
  const skillMode = read("skillMode");

  return {
    q: clip(read("q"), 120),
    designation: clip(read("designation"), 80),
    skills: read("skills")
      .split(",")
      .map((skill) => clip(skill.trim(), 40))
      .filter(Boolean)
      .slice(0, 10),
    skillMode: skillMode === "all" ? "all" : "any",
    minExperience: minExperience != null && minExperience >= 0 && minExperience <= 60 ? minExperience : undefined,
    maxExperience: maxExperience != null && maxExperience >= 0 && maxExperience <= 60 ? maxExperience : undefined,
    city: clip(read("city"), 80),
    state: clip(read("state"), 80),
    country: clip(read("country"), 80),
    education: clip(read("education"), 80),
    institution: clip(read("institution"), 80),
    graduationYear: graduationYear != null && graduationYear >= 1950 && graduationYear <= 2100 ? graduationYear : undefined,
    company: clip(read("company"), 80),
    previousCompany: clip(read("previousCompany"), 80),
    pincode: /^\d{6}$/.test(read("pincode")) ? read("pincode") : "",
    source: isCandidateSource(sourceValue) ? sourceValue : undefined,
    status: isCandidateStatus(statusValue) ? statusValue : undefined,
    createdBy: /^[a-f\d]{24}$/i.test(read("createdBy")) ? read("createdBy") : "",
    createdFrom: readDate(read("createdFrom")),
    createdTo: readDate(read("createdTo")),
    page: positiveInt(read("page"), 1),
    limit: Math.min(positiveInt(read("limit"), 20), 50),
    sortBy: sortBy === "fullName" || sortBy === "experience" ? sortBy : "createdAt",
    sortOrder: sortOrder === "asc" ? "asc" : "desc",
  };
}

export function candidateListFilter(query: CandidateListQuery) {
  const clauses: Record<string, unknown>[] = [];
  const text = (field: string, value: string) => ({ [field]: { $regex: escapeRegex(value), $options: "i" } });

  if (query.q) {
    const pattern = { $regex: escapeRegex(query.q), $options: "i" };
    clauses.push({
      $or: [
        { fullName: pattern },
        { emails: pattern },
        { "phones.e164": pattern },
        { "phones.nationalNumber": pattern },
        { "professional.currentCompany": pattern },
      ],
    });
  }
  if (query.designation) {
    clauses.push(text("professional.designation", query.designation));
  }
  if (query.skills.length > 0) {
    const skillClauses = query.skills.map((skill) => text("professional.skills.canonicalName", skill));
    clauses.push(query.skillMode === "all" ? { $and: skillClauses } : { $or: skillClauses });
  }
  if (query.minExperience != null || query.maxExperience != null) {
    clauses.push({
      "professional.totalExperienceYears": {
        ...(query.minExperience != null ? { $gte: query.minExperience } : {}),
        ...(query.maxExperience != null ? { $lte: query.maxExperience } : {}),
      },
    });
  }
  if (query.city) clauses.push(text("currentLocation.city", query.city));
  if (query.state) clauses.push(text("currentLocation.state", query.state));
  if (query.country) clauses.push(text("currentLocation.country", query.country));
  if (query.education) clauses.push(text("education.qualification", query.education));
  if (query.institution) clauses.push(text("education.institution", query.institution));
  if (query.graduationYear != null) clauses.push({ "education.graduationYear": query.graduationYear });
  if (query.company) clauses.push(text("professional.currentCompany", query.company));
  if (query.previousCompany) clauses.push(text("professional.previousCompanies", query.previousCompany));
  if (query.pincode) clauses.push({ "currentLocation.pincode": query.pincode });
  if (query.source) clauses.push({ source: query.source });
  if (query.status) clauses.push({ status: query.status });
  if (query.createdBy) clauses.push({ createdBy: query.createdBy });
  if (query.createdFrom || query.createdTo) {
    clauses.push({
      createdAt: {
        ...(query.createdFrom ? { $gte: new Date(`${query.createdFrom}T00:00:00.000Z`) } : {}),
        ...(query.createdTo ? { $lt: new Date(Date.parse(`${query.createdTo}T00:00:00.000Z`) + 24 * 60 * 60 * 1000) } : {}),
      },
    });
  }

  const direction = query.sortOrder === "asc" ? 1 : -1;
  return {
    filter: clauses.length > 0 ? { $and: clauses } : {},
    sort: { [SORT_FIELDS[query.sortBy]]: direction } as Record<string, 1 | -1>,
  };
}

export function hasCandidateFilters(query: CandidateListQuery) {
  return Boolean(
    query.q ||
      query.designation ||
      query.skills.length ||
      query.minExperience != null ||
      query.maxExperience != null ||
      query.city ||
      query.state ||
      query.country ||
      query.education ||
      query.institution ||
      query.graduationYear != null ||
      query.company ||
      query.previousCompany ||
      query.pincode ||
      query.source ||
      query.status ||
      query.createdBy ||
      query.createdFrom ||
      query.createdTo,
  );
}

export function candidateListHref(query: CandidateListQuery, page = query.page) {
  const params = new URLSearchParams();
  const set = (name: string, value: string | number | undefined) => {
    if (value != null && String(value) !== "") {
      params.set(name, String(value));
    }
  };
  set("q", query.q);
  set("designation", query.designation);
  set("skills", query.skills.join(","));
  if (query.skills.length > 0 && query.skillMode === "all") params.set("skillMode", "all");
  set("minExperience", query.minExperience);
  set("maxExperience", query.maxExperience);
  set("city", query.city);
  set("state", query.state);
  set("country", query.country);
  set("education", query.education);
  set("institution", query.institution);
  set("graduationYear", query.graduationYear);
  set("company", query.company);
  set("previousCompany", query.previousCompany);
  set("pincode", query.pincode);
  set("source", query.source);
  set("status", query.status);
  set("createdBy", query.createdBy);
  set("createdFrom", query.createdFrom);
  set("createdTo", query.createdTo);
  if (query.sortBy !== "createdAt") params.set("sortBy", query.sortBy);
  if (query.sortOrder !== "desc") params.set("sortOrder", query.sortOrder);
  if (page > 1) params.set("page", String(page));
  const text = params.toString();
  return text ? `/dashboard?${text}` : "/dashboard";
}

function readParam(source: QuerySource, name: string) {
  const value = source instanceof URLSearchParams ? source.get(name) : source[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

function clip(value: string, max: number) {
  return value.slice(0, max);
}

function positiveInt(value: string, fallback: number) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function readNumber(value: string) {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function readDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : undefined;
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
