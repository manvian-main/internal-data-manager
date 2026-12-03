export type ReviewStatus = "needs_review" | "confirmed" | "not_provided";
export type FieldSource = "rule_parser" | "manual" | "not_provided";
export type ExtractionStatus = "success" | "partial" | "no_text" | "failed";

export type ExtractedField<T> = {
  value: T | null;
  source: FieldSource;
  confidence?: number;
  evidence?: string;
  reviewStatus: ReviewStatus;
};

export type ExtractedPhone = {
  countryCode: string;
  nationalNumber: string;
  e164: string;
  source: "rule_parser";
};

export type ExtractedEducation = {
  qualification: string;
  institution?: string;
  year?: string;
  source: "rule_parser";
};

export type ExtractionResult = {
  fullName: ExtractedField<string>;
  email: ExtractedField<string>;
  phones: ExtractedPhone[];
  currentLocation: ExtractedField<string>;
  pincode: ExtractedField<string>;
  currentDesignation: ExtractedField<string>;
  currentCompany: ExtractedField<string>;
  skills: string[];
  education: ExtractedEducation[];
  experienceYears: ExtractedField<number>;
};

export function missingField<T>(): ExtractedField<T> {
  return { value: null, source: "not_provided", reviewStatus: "not_provided" };
}

export function parsedField<T>(value: T, confidence: number, evidence?: string): ExtractedField<T> {
  return {
    value,
    source: "rule_parser",
    confidence,
    evidence,
    reviewStatus: "needs_review",
  };
}
