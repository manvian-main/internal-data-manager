import "server-only";
import mongoose from "mongoose";
import { recordAudit } from "@/modules/audit/audit.service";
import { candidateListFilter, type CandidateListQuery } from "@/modules/candidates/candidate-query";
import { matchCandidate, type DuplicateStrength, type MatchReason } from "@/modules/candidates/duplicate-match";
import { CandidateModel, toCandidateRecord, type CandidateRecord } from "@/modules/candidates/candidate.model";
import { validateRegistration, type RegistrationDraft, type RegistrationInput } from "@/modules/candidates/candidate.validation";
import { connectToDatabase } from "@/lib/mongodb";
import { PendingUploadModel } from "@/modules/resumes/pending-upload.model";
import { ResumeModel, toResumeRecord, type ResumeRecord } from "@/modules/resumes/resume.model";
import type { UserRecord } from "@/modules/users/user.model";

export class CandidateServiceError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly errors?: string[];

  constructor(status: number, message: string, code?: string, errors?: string[]) {
    super(message);
    this.name = "CandidateServiceError";
    this.status = status;
    this.code = code;
    this.errors = errors;
  }
}

export type DuplicateMatch = {
  candidateId: string;
  fullName: string;
  emails: string[];
  phones: string[];
  designation: string;
  city?: string;
  reasons: MatchReason[];
  strength: DuplicateStrength;
  sameFile: boolean;
};

type RegistrationRequest = RegistrationInput & {
  pendingUploadId: string;
  decision: "create" | "attach";
  candidateId?: string;
  updateExisting?: boolean;
  overrideDuplicateFile?: boolean;
};

export async function findReviewDuplicates(user: UserRecord, input: RegistrationInput & { pendingUploadId?: string }) {
  const parsed = parseDraft(input);
  const pending = input.pendingUploadId ? await loadReadyUpload(user, input.pendingUploadId) : null;
  return findDuplicates(parsed, pending?.sha256 ?? undefined);
}

export async function registerCandidate(user: UserRecord, input: RegistrationRequest) {
  const parsed = parseDraft(input);
  const pending = await loadReadyUpload(user, input.pendingUploadId);
  if (pending.status === "registered" && pending.candidateId) {
    const resume = await ResumeModel.findOne({ pendingUploadId: pending._id }).exec();
    return {
      candidateId: pending.candidateId.toString(),
      resumeId: resume?._id.toString() ?? "",
      decision: pending.registrationDecision ?? "created",
      alreadyRegistered: true,
    };
  }

  if (!pending.sha256 || !pending.driveFileId || !pending.driveFolderId || pending.sizeBytes == null) {
    throw new CandidateServiceError(409, "The resume file is not ready to register.");
  }

  const targetId = input.decision === "attach" ? input.candidateId : undefined;
  if (input.decision === "attach" && !targetId) {
    throw new CandidateServiceError(400, "Choose the candidate who should receive this resume.");
  }
  if (targetId) {
    await requireCandidate(targetId);
    await rejectDuplicateFile(targetId, pending.sha256, input.overrideDuplicateFile === true);
  }

  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const candidateId =
      input.decision === "create"
        ? await insertCandidate(parsed, user, session)
        : await attachCandidate(targetId as string, parsed, user, input.updateExisting === true, session);

    const current = await ResumeModel.findOne({ candidateId }).sort({ version: -1 }).session(session).exec();
    const version = (current?.version ?? 0) + 1;
    if (current) {
      await ResumeModel.updateMany({ candidateId, isLatest: true }, { $set: { isLatest: false } }, { session }).exec();
    }

    const createdResume = await ResumeModel.create(
      [
        {
          candidateId,
          pendingUploadId: pending._id,
          storage: {
            provider: "google_drive",
            storageAccountId: pending.storageAccountId,
            driveFileId: pending.driveFileId,
            driveFolderId: pending.driveFolderId,
            originalFilename: pending.originalFilename,
            mimeType: pending.mimeType,
            sizeBytes: pending.sizeBytes,
            sha256: pending.sha256,
          },
          version,
          isLatest: true,
          uploadStatus: "available",
          uploadedBy: user.id,
          uploadedAt: new Date(),
        },
      ],
      { session },
    );

    const registered = await PendingUploadModel.updateOne(
      { _id: pending._id, status: "ready_for_review" },
      {
        $set: {
          status: "registered",
          candidateId,
          registrationDecision: input.decision === "create" ? "created" : "attached",
          decidedBy: user.id,
        },
        $unset: { expiresAt: "" },
      },
      { session },
    ).exec();

    if (registered.modifiedCount !== 1) {
      throw new CandidateServiceError(409, "This resume was already registered.");
    }

    await session.commitTransaction();
    const candidateIdText = candidateId.toString();
    const resumeId = createdResume[0]._id.toString();
    await recordAudit({
      actorId: user.id,
      action: input.decision === "create" ? "candidate.created" : "candidate.resume_attached",
      candidateId: candidateIdText,
      resumeId,
      summary: input.decision === "create" ? `Registered ${parsed.fullName}.` : `Added a resume to ${parsed.fullName}.`,
    });
    return {
      candidateId: candidateIdText,
      resumeId,
      decision: input.decision === "create" ? "created" : "attached",
      alreadyRegistered: false,
    };
  } catch (error) {
    await session.abortTransaction();
    if (isDuplicateKey(error)) {
      const resume = await ResumeModel.findOne({ pendingUploadId: pending._id }).exec();
      if (resume) {
        return {
          candidateId: resume.candidateId.toString(),
          resumeId: resume._id.toString(),
          decision: input.decision === "create" ? "created" : "attached",
          alreadyRegistered: true,
        };
      }
    }
    throw error;
  } finally {
    session.endSession();
  }
}

export async function listCandidates(query: CandidateListQuery) {
  await connectToDatabase();
  const { filter, sort } = candidateListFilter(query);
  const [candidates, total] = await Promise.all([
    CandidateModel.find(filter)
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .exec(),
    CandidateModel.countDocuments(filter).exec(),
  ]);

  return {
    candidates: candidates.map(toCandidateRecord),
    page: query.page,
    limit: query.limit,
    total,
  };
}

export async function getCandidate(candidateId: string) {
  const candidate = await requireCandidate(candidateId);
  await connectToDatabase();
  const resumes = await ResumeModel.find({ candidateId: candidate.id, uploadStatus: { $ne: "deleted" } })
    .sort({ version: -1 })
    .exec();
  return { candidate, resumes: resumes.map(toResumeRecord) };
}

export async function updateCandidate(user: UserRecord, candidateId: string, input: RegistrationInput) {
  const parsed = parseDraft(input);
  await requireCandidate(candidateId);
  await connectToDatabase();
  const updated = await CandidateModel.findByIdAndUpdate(candidateId, { $set: candidateFields(parsed, user.id, false) }, { returnDocument: "after" }).exec();
  if (!updated) {
    throw new CandidateServiceError(404, "Candidate was not found.");
  }
  await recordAudit({
    actorId: user.id,
    action: "candidate.updated",
    candidateId,
    summary: `Updated ${parsed.fullName}.`,
  });
  return toCandidateRecord(updated);
}

export async function findStoredDuplicates(candidateId: string) {
  const candidate = await requireCandidate(candidateId);
  await connectToDatabase();
  const resumes = await ResumeModel.find({ candidateId, uploadStatus: { $ne: "deleted" } }).select("storage.sha256").exec();
  const matches = await findDuplicates(
    {
      emails: candidate.emails,
      phones: candidate.phones.flatMap((phone) =>
        phone.e164
          ? [{ countryCode: phone.countryCode ?? "", nationalNumber: phone.nationalNumber, e164: phone.e164, isPrimary: phone.isPrimary }]
          : [],
      ),
      normalizedName: candidate.normalizedName,
      city: candidate.city,
    },
    resumes[0]?.storage?.sha256,
  );
  return matches.filter((match) => match.candidateId !== candidateId);
}

async function findDuplicates(
  draft: Pick<RegistrationDraft, "emails" | "phones" | "normalizedName" | "city">,
  sha256?: string,
): Promise<DuplicateMatch[]> {
  await connectToDatabase();
  const or: mongoose.QueryFilter<unknown>[] = [];
  if (draft.emails.length > 0) {
    or.push({ emails: { $in: draft.emails } });
  }
  const e164 = draft.phones.map((phone) => phone.e164);
  if (e164.length > 0) {
    or.push({ "phones.e164": { $in: e164 } });
  }
  if (draft.normalizedName) {
    or.push({ normalizedName: draft.normalizedName });
  }

  const identity = or.length > 0 ? await CandidateModel.find({ $or: or }).limit(20).exec() : [];
  const hashed = sha256
    ? await ResumeModel.find({ "storage.sha256": sha256, uploadStatus: { $ne: "deleted" } }).limit(20).exec()
    : [];
  const ids = new Set<string>([...identity.map((item) => item._id.toString()), ...hashed.map((item) => item.candidateId.toString())]);
  if (ids.size === 0) {
    return [];
  }

  const candidates = await CandidateModel.find({ _id: { $in: [...ids] } }).exec();
  const hashes = await ResumeModel.find({
    candidateId: { $in: [...ids] },
    uploadStatus: { $ne: "deleted" },
  })
    .select("candidateId storage.sha256")
    .exec();
  const hashesByCandidate = new Map<string, string[]>();
  for (const resume of hashes) {
    const key = resume.candidateId.toString();
    const values = hashesByCandidate.get(key) ?? [];
    if (resume.storage?.sha256) {
      values.push(resume.storage.sha256);
    }
    hashesByCandidate.set(key, values);
  }

  const matches: DuplicateMatch[] = [];
  for (const candidate of candidates) {
    const record = toCandidateRecord(candidate);
    const matched = matchCandidate(
      {
        emails: draft.emails,
        phones: e164,
        normalizedName: draft.normalizedName,
        city: draft.city,
        sha256,
      },
      {
        emails: record.emails,
        phones: record.phones.flatMap((phone) => (phone.e164 ? [phone.e164] : [])),
        normalizedName: record.normalizedName,
        city: record.city,
        sha256s: hashesByCandidate.get(record.id) ?? [],
      },
    );
    if (!matched) {
      continue;
    }
    matches.push({
      candidateId: record.id,
      fullName: record.fullName,
      emails: record.emails,
      phones: record.phones.flatMap((phone) => (phone.e164 ? [phone.e164] : [])),
      designation: record.designationNotProvided ? "Not provided" : record.designation,
      city: record.city,
      reasons: matched.reasons,
      strength: matched.strength,
      sameFile: matched.reasons.includes("same_file"),
    });
  }

  return matches.sort((left, right) => Number(right.strength === "strong") - Number(left.strength === "strong")).slice(0, 8);
}

async function insertCandidate(draft: RegistrationDraft, user: UserRecord, session: mongoose.ClientSession) {
  const created = await CandidateModel.create([{ ...candidateFields(draft, user.id, true), createdBy: user.id }], { session });
  return created[0]._id;
}

async function attachCandidate(
  candidateId: string,
  draft: RegistrationDraft,
  user: UserRecord,
  updateExisting: boolean,
  session: mongoose.ClientSession,
) {
  if (!updateExisting) {
    return new mongoose.Types.ObjectId(candidateId);
  }

  const updated = await CandidateModel.findByIdAndUpdate(candidateId, { $set: candidateFields(draft, user.id, false) }, { session, returnDocument: "after" }).exec();
  if (!updated) {
    throw new CandidateServiceError(404, "Candidate was not found.");
  }
  return updated._id;
}

function candidateFields(draft: RegistrationDraft, userId: string, includeCreatedBy: boolean) {
  return {
    fullName: draft.fullName,
    normalizedName: draft.normalizedName,
    emails: draft.emails,
    phones: draft.phones,
    currentLocation: {
      city: draft.city,
      pincode: draft.pincode,
      isNotProvided: draft.locationNotProvided,
    },
    professional: {
      designation: draft.designation,
      designationNotProvided: draft.designationNotProvided,
      totalExperienceYears: draft.experienceYears,
      experienceNotProvided: draft.experienceNotProvided,
      currentCompany: draft.company,
      previousCompanies: draft.previousCompanies,
      skills: draft.skills.map((skill) => ({ canonicalName: skill, source: "manual" as const })),
      skillsNotProvided: draft.skillsNotProvided,
    },
    education: draft.education,
    educationNotProvided: draft.educationNotProvided,
    source: draft.source,
    status: draft.status,
    notes: draft.notes,
    updatedBy: userId,
    ...(includeCreatedBy ? { createdBy: userId } : {}),
  };
}

async function loadReadyUpload(user: UserRecord, pendingUploadId: string) {
  if (!mongoose.isValidObjectId(pendingUploadId)) {
    throw new CandidateServiceError(404, "Upload was not found.");
  }

  await connectToDatabase();
  const pending = await PendingUploadModel.findById(pendingUploadId).exec();
  if (!pending) {
    throw new CandidateServiceError(404, "Upload was not found.");
  }
  if (pending.uploadedBy.toString() !== user.id && user.role !== "admin") {
    throw new CandidateServiceError(403, "You cannot register this upload.");
  }
  if (pending.status !== "ready_for_review" && pending.status !== "registered") {
    throw new CandidateServiceError(409, "This resume is not ready to register.");
  }
  return pending;
}

async function requireCandidate(candidateId: string) {
  if (!mongoose.isValidObjectId(candidateId)) {
    throw new CandidateServiceError(404, "Candidate was not found.");
  }
  await connectToDatabase();
  const candidate = await CandidateModel.findById(candidateId).exec();
  if (!candidate) {
    throw new CandidateServiceError(404, "Candidate was not found.");
  }
  return toCandidateRecord(candidate);
}

async function rejectDuplicateFile(candidateId: string, sha256: string, overrideDuplicateFile: boolean) {
  if (overrideDuplicateFile) {
    return;
  }
  const existing = await ResumeModel.findOne({
    candidateId,
    "storage.sha256": sha256,
    uploadStatus: { $ne: "deleted" },
  }).exec();
  if (existing) {
    throw new CandidateServiceError(409, "This file is already stored for that candidate.", "duplicate_file");
  }
}

function parseDraft(input: RegistrationInput) {
  const parsed = validateRegistration(input);
  if (!parsed.ok) {
    throw new CandidateServiceError(
      400,
      parsed.errors[0] ?? "The candidate details are incomplete.",
      undefined,
      parsed.errors,
    );
  }
  return parsed.value;
}

function isDuplicateKey(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: number }).code === 11000;
}

export type { CandidateRecord, ResumeRecord };
