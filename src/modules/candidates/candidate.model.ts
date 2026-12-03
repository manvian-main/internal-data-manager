import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";
import type { CandidateSource, CandidateStatus } from "@/modules/candidates/candidate-options";

const phoneSchema = new Schema(
  {
    countryCode: { type: String },
    nationalNumber: { type: String, required: true },
    e164: { type: String },
    label: { type: String },
    isPrimary: { type: Boolean, required: true },
  },
  { _id: false },
);

const educationSchema = new Schema(
  {
    qualification: { type: String, required: true },
    specialization: { type: String },
    institution: { type: String },
    graduationYear: { type: Number },
    status: { type: String, enum: ["completed", "pursuing", "not_specified"] },
    notProvided: { type: Boolean },
  },
  { _id: false },
);

const candidateSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    normalizedName: { type: String, required: true, trim: true },
    emails: { type: [String], required: true, default: [] },
    phones: { type: [phoneSchema], required: true, default: [] },
    currentLocation: {
      city: { type: String },
      state: { type: String },
      country: { type: String },
      pincode: { type: String },
      isNotProvided: { type: Boolean, required: true, default: false },
    },
    professional: {
      designation: { type: String, required: true, default: "" },
      designationNotProvided: { type: Boolean, required: true, default: false },
      totalExperienceYears: { type: Number, default: null },
      experienceNotProvided: { type: Boolean, required: true, default: false },
      currentCompany: { type: String },
      previousCompanies: { type: [String], required: true, default: [] },
      skills: {
        type: [
          new Schema(
            {
              canonicalName: { type: String, required: true },
              source: { type: String, required: true, enum: ["rule_parser", "manual"] },
            },
            { _id: false },
          ),
        ],
        required: true,
        default: [],
      },
      skillsNotProvided: { type: Boolean, required: true, default: false },
    },
    education: { type: [educationSchema], required: true, default: [] },
    educationNotProvided: { type: Boolean, required: true, default: false },
    source: {
      type: String,
      required: true,
      enum: ["linkedin", "referral", "job_portal", "email", "agency", "other"],
    },
    status: {
      type: String,
      required: true,
      enum: ["new", "contacted", "shortlisted", "on_hold", "rejected", "placed"],
      default: "new",
    },
    notes: { type: String },
    createdBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, required: true, ref: "User" },
  },
  { timestamps: true, collection: "candidates" },
);

candidateSchema.index({ normalizedName: 1 });
candidateSchema.index({ emails: 1 });
candidateSchema.index({ "phones.e164": 1 });
candidateSchema.index({ "professional.designation": 1 });
candidateSchema.index({ "professional.skills.canonicalName": 1 });
candidateSchema.index({ "professional.totalExperienceYears": 1 });
candidateSchema.index({ "currentLocation.city": 1, "currentLocation.state": 1 });
candidateSchema.index({ createdAt: -1 });

type CandidateDocument = InferSchemaType<typeof candidateSchema> & {
  _id: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
};

export type CandidateRecord = {
  id: string;
  fullName: string;
  normalizedName: string;
  emails: string[];
  phones: Array<{
    countryCode?: string;
    nationalNumber: string;
    e164?: string;
    isPrimary: boolean;
  }>;
  city?: string;
  pincode?: string;
  locationNotProvided: boolean;
  designation: string;
  designationNotProvided: boolean;
  experienceYears: number | null;
  experienceNotProvided: boolean;
  company?: string;
  previousCompanies: string[];
  skills: string[];
  skillsNotProvided: boolean;
  education: Array<{
    qualification: string;
    specialization?: string;
    institution?: string;
    graduationYear?: number;
    status?: "completed" | "pursuing" | "not_specified";
  }>;
  educationNotProvided: boolean;
  source: CandidateSource;
  status: CandidateStatus;
  notes?: string;
  createdBy: string;
  updatedBy: string;
  createdAt: Date;
  updatedAt: Date;
};

export const CandidateModel: Model<CandidateDocument> =
  mongoose.models.Candidate ?? mongoose.model<CandidateDocument>("Candidate", candidateSchema);

export function toCandidateRecord(candidate: CandidateDocument): CandidateRecord {
  const location = candidate.currentLocation;
  const professional = candidate.professional;

  return {
    id: candidate._id.toString(),
    fullName: candidate.fullName,
    normalizedName: candidate.normalizedName,
    emails: candidate.emails ?? [],
    phones: (candidate.phones ?? []).map((phone) => ({
      countryCode: phone.countryCode ?? undefined,
      nationalNumber: phone.nationalNumber,
      e164: phone.e164 ?? undefined,
      isPrimary: phone.isPrimary,
    })),
    city: location?.city ?? undefined,
    pincode: location?.pincode ?? undefined,
    locationNotProvided: location?.isNotProvided ?? false,
    designation: professional?.designation ?? "",
    designationNotProvided: professional?.designationNotProvided ?? false,
    experienceYears: professional?.totalExperienceYears ?? null,
    experienceNotProvided: professional?.experienceNotProvided ?? false,
    company: professional?.currentCompany ?? undefined,
    previousCompanies: professional?.previousCompanies ?? [],
    skills: (professional?.skills ?? []).map((skill) => skill.canonicalName),
    skillsNotProvided: professional?.skillsNotProvided ?? false,
    education: (candidate.education ?? []).map((entry) => ({
      qualification: entry.qualification,
      specialization: entry.specialization ?? undefined,
      institution: entry.institution ?? undefined,
      graduationYear: entry.graduationYear ?? undefined,
      status: entry.status ?? undefined,
    })),
    educationNotProvided: candidate.educationNotProvided ?? false,
    source: candidate.source,
    status: candidate.status,
    notes: candidate.notes ?? undefined,
    createdBy: candidate.createdBy.toString(),
    updatedBy: candidate.updatedBy.toString(),
    createdAt: candidate.createdAt,
    updatedAt: candidate.updatedAt,
  };
}
