export const CANDIDATE_SOURCES = [
  { value: "linkedin", label: "LinkedIn" },
  { value: "referral", label: "Referral" },
  { value: "job_portal", label: "Job portal" },
  { value: "email", label: "Email" },
  { value: "agency", label: "Agency" },
  { value: "other", label: "Other" },
] as const;

export const CANDIDATE_STATUSES = [
  { value: "new", label: "New" },
  { value: "contacted", label: "Contacted" },
  { value: "shortlisted", label: "Shortlisted" },
  { value: "on_hold", label: "On hold" },
  { value: "rejected", label: "Rejected" },
  { value: "placed", label: "Placed" },
] as const;

export type CandidateSource = (typeof CANDIDATE_SOURCES)[number]["value"];
export type CandidateStatus = (typeof CANDIDATE_STATUSES)[number]["value"];

export function isCandidateSource(value: string): value is CandidateSource {
  return CANDIDATE_SOURCES.some((source) => source.value === value);
}

export function isCandidateStatus(value: string): value is CandidateStatus {
  return CANDIDATE_STATUSES.some((status) => status.value === value);
}
