export type MatchReason =
  | "same_file"
  | "same_email"
  | "same_phone"
  | "same_name_and_contact"
  | "same_name_and_location"
  | "same_name";

export type DuplicateStrength = "strong" | "weak";

const REASON_LABELS: Record<MatchReason, string> = {
  same_file: "Same resume file",
  same_email: "Same email",
  same_phone: "Same phone",
  same_name_and_contact: "Same name and contact",
  same_name_and_location: "Same name and location",
  same_name: "Same name only",
};

export function describeMatchReason(reason: MatchReason) {
  return REASON_LABELS[reason];
}

export function matchCandidate(input: {
  emails: readonly string[];
  phones: readonly string[];
  normalizedName: string;
  city?: string;
  sha256?: string;
}, candidate: {
  emails: readonly string[];
  phones: readonly string[];
  normalizedName: string;
  city?: string;
  sha256s: readonly string[];
}): { reasons: MatchReason[]; strength: DuplicateStrength } | null {
  const reasons: MatchReason[] = [];
  const sameEmail = shares(input.emails, candidate.emails);
  const samePhone = shares(input.phones, candidate.phones);
  const sameName = input.normalizedName.length > 0 && input.normalizedName === candidate.normalizedName;
  const sameCity =
    sameName &&
    Boolean(input.city) &&
    Boolean(candidate.city) &&
    input.city?.toLowerCase() === candidate.city?.toLowerCase();

  if (input.sha256 && candidate.sha256s.includes(input.sha256)) {
    reasons.push("same_file");
  }
  if (sameEmail) {
    reasons.push("same_email");
  }
  if (samePhone) {
    reasons.push("same_phone");
  }
  if (sameName && (sameEmail || samePhone)) {
    reasons.push("same_name_and_contact");
  }
  if (sameCity) {
    reasons.push("same_name_and_location");
  }
  if (sameName && reasons.length === 0) {
    reasons.push("same_name");
  }

  if (reasons.length === 0) {
    return null;
  }

  const strength = reasons.every((reason) => reason === "same_name" || reason === "same_name_and_location")
    ? "weak"
    : "strong";

  return { reasons, strength };
}

function shares(left: readonly string[], right: readonly string[]) {
  const values = new Set(right);
  return left.some((value) => values.has(value));
}
