import { z } from "zod";

export const candidateFieldsSchema = z.object({
  fullName: z.string().optional(),
  emails: z.array(z.string()).max(5).optional(),
  phones: z.array(z.string()).max(2).optional(),
  location: z.string().optional(),
  locationNotProvided: z.boolean().optional(),
  pincode: z.string().optional(),
  designation: z.string().optional(),
  designationNotProvided: z.boolean().optional(),
  experienceYears: z.number().nullable().optional(),
  experienceNotProvided: z.boolean().optional(),
  company: z.string().optional(),
  previousCompanies: z.array(z.string()).max(10).optional(),
  skills: z.array(z.string()).max(40).optional(),
  skillsNotProvided: z.boolean().optional(),
  education: z
    .array(
      z.object({
        qualification: z.string().optional(),
        specialization: z.string().optional(),
        institution: z.string().optional(),
        graduationYear: z.number().int().optional(),
      }),
    )
    .max(6)
    .optional(),
  educationNotProvided: z.boolean().optional(),
  source: z.string().optional(),
  status: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

export const registrationSchema = candidateFieldsSchema.extend({
  pendingUploadId: z.string().min(1),
  decision: z.enum(["create", "attach"]),
  candidateId: z.string().optional(),
  updateExisting: z.boolean().optional(),
  overrideDuplicateFile: z.boolean().optional(),
});

export const duplicateSearchSchema = candidateFieldsSchema.extend({
  pendingUploadId: z.string().min(1).optional(),
});
