"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CANDIDATE_SOURCES } from "@/modules/candidates/candidate-options";
import { validateRegistration } from "@/modules/candidates/candidate.validation";
import { describeMatchReason, type MatchReason } from "@/modules/candidates/duplicate-match";
import type { ExtractionResult } from "@/modules/parsing/extraction";

type EducationDraft = { qualification: string; institution: string; year: string };

type ReviewDraft = {
  fullName: string;
  email: string;
  phone1: string;
  phone2: string;
  location: string;
  locationNotProvided: boolean;
  pincode: string;
  designation: string;
  designationNotProvided: boolean;
  company: string;
  previousCompanies: string;
  skills: string[];
  skillsNotProvided: boolean;
  education: EducationDraft[];
  educationNotProvided: boolean;
  experienceYears: string;
  experienceNotProvided: boolean;
  source: string;
  notes: string;
};

type DuplicateMatch = {
  candidateId: string;
  fullName: string;
  emails: string[];
  designation: string;
  city?: string;
  reasons: MatchReason[];
  strength: "strong" | "weak";
  sameFile: boolean;
};

const emptyDraft: ReviewDraft = {
  fullName: "",
  email: "",
  phone1: "",
  phone2: "",
  location: "",
  locationNotProvided: false,
  pincode: "",
  designation: "",
  designationNotProvided: false,
  company: "",
  previousCompanies: "",
  skills: [],
  skillsNotProvided: false,
  education: [{ qualification: "", institution: "", year: "" }],
  educationNotProvided: false,
  experienceYears: "",
  experienceNotProvided: false,
  source: "",
  notes: "",
};

export function AddResume() {
  const [file, setFile] = useState<File | null>(null);
  const [status, setStatus] = useState<"idle" | "uploading" | "reading" | "ready" | "error">("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState<ReviewDraft>(emptyDraft);
  const [pendingUploadId, setPendingUploadId] = useState<string | null>(null);
  const [storageAccountEmail, setStorageAccountEmail] = useState<string | null>(null);
  const [extractionNote, setExtractionNote] = useState<string | null>(null);

  async function uploadResume() {
    if (!file) {
      setMessage("Choose a PDF or DOCX file.");
      setStatus("error");
      return;
    }

    setStatus("uploading");
    setMessage(null);

    try {
      const sessionResponse = await fetch("/api/resumes/upload-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
        }),
      });
      const sessionBody = (await sessionResponse.json()) as { error?: string; pendingUploadId?: string; uploadUrl?: string };
      if (!sessionResponse.ok || !sessionBody.pendingUploadId || !sessionBody.uploadUrl) {
        throw new Error(sessionBody.error ?? "The upload could not be started.");
      }

      const driveResponse = await fetch(sessionBody.uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": file.type || "application/octet-stream",
          "Content-Range": `bytes 0-${file.size - 1}/${file.size}`,
        },
        body: file,
      });
      const driveBody = (await driveResponse.json()) as { id?: string; error?: { message?: string } };
      if (!driveResponse.ok || !driveBody.id) {
        throw new Error(driveBody.error?.message ?? "Drive did not accept the file.");
      }

      setStatus("reading");
      const completeResponse = await fetch(`/api/resumes/${sessionBody.pendingUploadId}/complete`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ driveFileId: driveBody.id }),
      });
      const completeBody = (await completeResponse.json()) as {
        error?: string;
        upload?: { extractionStatus?: string; extractionResult?: ExtractionResult; storageAccountEmail?: string };
      };
      if (!completeResponse.ok || !completeBody.upload?.extractionResult) {
        throw new Error(completeBody.error ?? "The resume could not be read.");
      }

      setDraft(draftFromExtraction(completeBody.upload.extractionResult));
      setPendingUploadId(sessionBody.pendingUploadId);
      setStorageAccountEmail(completeBody.upload.storageAccountEmail ?? null);
      setExtractionNote(noteForStatus(completeBody.upload.extractionStatus));
      setStatus("ready");
    } catch (error) {
      setStatus("error");
      setMessage(error instanceof Error ? error.message : "The resume could not be uploaded.");
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="text-3xl font-medium tracking-tight">Add resume</h1>
        <p className="mt-2 text-muted-foreground">
          The file goes directly to the configured Drive account. Review the fields, then register
          the candidate.
        </p>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Upload</CardTitle>
          <CardDescription>PDF or DOCX, up to the configured size limit.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            type="file"
            accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            className="block w-full text-sm"
            onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          />
          <Button type="button" onClick={() => void uploadResume()} disabled={status === "uploading" || status === "reading"}>
            {status === "uploading" ? "Uploading…" : status === "reading" ? "Reading resume…" : "Upload resume"}
          </Button>
          {message ? <p className="text-sm text-destructive">{message}</p> : null}
        </CardContent>
      </Card>
      {status === "ready" && pendingUploadId ? (
        <div className="fixed inset-0 z-40 flex flex-col bg-background md:flex-row">
          <section className="flex min-h-0 min-w-0 flex-1 flex-col border-b md:border-r md:border-b-0">
            <p className="border-b px-4 py-3 text-sm text-muted-foreground">
              {storageAccountEmail
                ? `Stored in ${storageAccountEmail}'s Drive. Compare the file with the fields on the right.`
                : "Compare the file with the fields on the right."}
            </p>
            <iframe
              title="Uploaded resume"
              src={`/api/resumes/${pendingUploadId}/preview`}
              className="h-[45vh] w-full bg-muted md:h-auto md:min-h-0 md:flex-1"
            />
          </section>
          <ReviewDrawer
            draft={draft}
            note={extractionNote}
            pendingUploadId={pendingUploadId}
            onChange={setDraft}
            onSkillsChange={(skills) => {
              setDraft((current) => ({ ...current, skills }));
              void persistSkills(pendingUploadId, skills, setMessage);
            }}
            onMessage={setMessage}
            onClose={() => setStatus("idle")}
          />
        </div>
      ) : null}
    </main>
  );
}

function ReviewDrawer({
  draft,
  note,
  pendingUploadId,
  onChange,
  onSkillsChange,
  onMessage,
  onClose,
}: {
  draft: ReviewDraft;
  note: string | null;
  pendingUploadId: string;
  onChange: (draft: ReviewDraft) => void;
  onSkillsChange: (skills: string[]) => void;
  onMessage: (message: string | null) => void;
  onClose: () => void;
}) {
  const router = useRouter();
  const [matches, setMatches] = useState<DuplicateMatch[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [choiceId, setChoiceId] = useState<string | null>(null);
  const [problems, setProblems] = useState<string[]>([]);

  function update(field: "fullName" | "email" | "phone1" | "phone2" | "location" | "pincode" | "designation" | "company" | "previousCompanies" | "experienceYears" | "notes", value: string) {
    onChange({ ...draft, [field]: value });
    setMatches(null);
    setProblems((current) => current.filter((problem) => fieldForProblem(problem) !== field));
  }

  function problemsFor(draftToCheck: ReviewDraft) {
    const parsed = validateRegistration(payloadFromDraft(draftToCheck, pendingUploadId));
    return parsed.ok ? [] : parsed.errors;
  }

  async function register(decision: "create" | "attach", extra?: { candidateId?: string; updateExisting?: boolean; overrideDuplicateFile?: boolean }) {
    const found = problemsFor(draft);
    if (found.length > 0) {
      setProblems(found);
      return;
    }

    setSaving(true);
    onMessage(null);
    setProblems([]);
    const response = await fetch(decision === "attach" && extra?.candidateId ? `/api/candidates/${extra.candidateId}/resumes` : "/api/candidates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...payloadFromDraft(draft, pendingUploadId), decision, ...extra }),
    });
    const body = (await response.json().catch(() => null)) as { error?: string; code?: string; candidateId?: string; errors?: string[] } | null;
    setSaving(false);
    if (!response.ok || !body?.candidateId) {
      if (body?.code === "duplicate_file") {
        setChoiceId(extra?.candidateId ?? choiceId);
      }
      const nextProblems = body?.errors?.length ? body.errors : [body?.error ?? "The candidate could not be registered."];
      setProblems(nextProblems);
      return;
    }
    router.push(`/candidates/${body.candidateId}`);
  }

  async function checkDuplicates() {
    const found = problemsFor(draft);
    if (found.length > 0) {
      setProblems(found);
      return;
    }

    setSaving(true);
    onMessage(null);
    setProblems([]);
    const response = await fetch("/api/candidates/duplicates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payloadFromDraft(draft, pendingUploadId)),
    });
    const body = (await response.json().catch(() => null)) as { error?: string; errors?: string[]; matches?: DuplicateMatch[] } | null;
    setSaving(false);
    if (!response.ok || !body?.matches) {
      setProblems(body?.errors?.length ? body.errors : [body?.error ?? "Possible duplicates could not be checked."]);
      return;
    }
    if (body.matches.length === 0) {
      await register("create");
      return;
    }
    setMatches(body.matches);
  }

  return (
    <aside className="h-[55vh] w-full shrink-0 overflow-y-auto border-l bg-card p-6 md:h-full md:w-[30rem]">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-xl font-medium">Review extracted fields</h2>
        <Button type="button" variant="outline" onClick={onClose}>
          Close
        </Button>
      </div>
      <p className="mt-2 text-sm text-muted-foreground">
        {note} Fields marked required must be filled, or marked as not in the resume. Nothing is saved as a candidate until you confirm it.
      </p>
      {problems.length > 0 ? (
        <div className="mt-4 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {problems.map((problem) => (
            <p key={problem}>{problem}</p>
          ))}
        </div>
      ) : null}
      <div className="mt-5 grid gap-3">
        <Field label="Full name" required value={draft.fullName} error={problemFor(problems, "fullName")} onChange={(value) => update("fullName", value)} />
        <Field label="Email" required value={draft.email} error={problemFor(problems, "email")} onChange={(value) => update("email", value)} />
        <Field label="Phone 1" required value={draft.phone1} error={problemFor(problems, "phone1")} onChange={(value) => update("phone1", value)} />
        <Field label="Phone 2" value={draft.phone2} onChange={(value) => update("phone2", value)} />
        <Field label="Current location" required value={draft.location} error={problemFor(problems, "location")} onChange={(value) => update("location", value)} disabled={draft.locationNotProvided} />
        <Check label="Location was not in the resume" checked={draft.locationNotProvided} onChange={(locationNotProvided) => onChange({ ...draft, locationNotProvided, location: locationNotProvided ? "" : draft.location })} />
        <Field label="Pincode" value={draft.pincode} error={problemFor(problems, "pincode")} onChange={(value) => update("pincode", value)} />
        <Field label="Current designation" required value={draft.designation} error={problemFor(problems, "designation")} onChange={(value) => update("designation", value)} disabled={draft.designationNotProvided} />
        <Check label="Designation was not in the resume" checked={draft.designationNotProvided} onChange={(designationNotProvided) => onChange({ ...draft, designationNotProvided, designation: designationNotProvided ? "" : draft.designation })} />
        <Field label="Current company" value={draft.company} onChange={(value) => update("company", value)} />
        <Field label="Previous companies" value={draft.previousCompanies} onChange={(value) => update("previousCompanies", value)} />
        <Field label="Experience (years)" required value={draft.experienceYears} error={problemFor(problems, "experienceYears")} onChange={(value) => update("experienceYears", value)} disabled={draft.experienceNotProvided} />
        <Check label="Experience was not in the resume" checked={draft.experienceNotProvided} onChange={(experienceNotProvided) => onChange({ ...draft, experienceNotProvided, experienceYears: experienceNotProvided ? "" : draft.experienceYears })} />
        <SkillField skills={draft.skills} disabled={draft.skillsNotProvided} error={problemFor(problems, "skills")} onChange={onSkillsChange} />
        <Check label="No skills were listed" checked={draft.skillsNotProvided} onChange={(skillsNotProvided) => { onChange({ ...draft, skillsNotProvided, skills: skillsNotProvided ? [] : draft.skills }); if (skillsNotProvided) onSkillsChange([]); }} />
        <EducationField entries={draft.education} disabled={draft.educationNotProvided} error={problemFor(problems, "education")} onChange={(education) => onChange({ ...draft, education })} />
        <Check label="Education was not in the resume" checked={draft.educationNotProvided} onChange={(educationNotProvided) => onChange({ ...draft, educationNotProvided, education: educationNotProvided ? [] : draft.education.length ? draft.education : [{ qualification: "", institution: "", year: "" }] })} />
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Source <span className="text-destructive">*</span></span>
          <select value={draft.source} onChange={(event) => { onChange({ ...draft, source: event.target.value }); setProblems((current) => current.filter((problem) => fieldForProblem(problem) !== "source")); }} className={`h-9 rounded-lg border bg-background px-3 ${problemFor(problems, "source") ? "border-destructive" : ""}`}>
            <option value="">Choose a source</option>
            {CANDIDATE_SOURCES.map((source) => (
              <option key={source.value} value={source.value}>{source.label}</option>
            ))}
          </select>
          {problemFor(problems, "source") ? <span className="text-xs text-destructive">{problemFor(problems, "source")}</span> : null}
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Notes</span>
          <textarea value={draft.notes} onChange={(event) => update("notes", event.target.value)} className="min-h-20 rounded-lg border bg-background px-3 py-2" />
        </label>
      </div>
      {matches && matches.length > 0 ? (
        <div className="mt-5 grid gap-3">
          <p className="text-sm font-medium">Possible existing candidates</p>
          {matches.map((match) => (
            <div key={match.candidateId} className="rounded-lg border p-3 text-sm">
              <p className="font-medium">{match.fullName}</p>
              <p className="text-muted-foreground">{match.designation}{match.city ? ` · ${match.city}` : ""}</p>
              <p className="mt-1">{match.reasons.map(describeMatchReason).join(", ")}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button type="button" disabled={saving} onClick={() => { setChoiceId(match.candidateId); void register("attach", { candidateId: match.candidateId, updateExisting: false }); }}>
                  Add resume to this person
                </Button>
                <Button type="button" variant="outline" disabled={saving} onClick={() => void register("attach", { candidateId: match.candidateId, updateExisting: true })}>
                  Add resume and update details
                </Button>
                {choiceId === match.candidateId && match.sameFile ? (
                  <Button type="button" variant="outline" disabled={saving} onClick={() => void register("attach", { candidateId: match.candidateId, overrideDuplicateFile: true })}>
                    Store another copy
                  </Button>
                ) : null}
                <a className="self-center text-primary" href={`/candidates/${match.candidateId}`} target="_blank" rel="noreferrer">
                  Open record
                </a>
              </div>
            </div>
          ))}
          <Button type="button" variant="outline" disabled={saving} onClick={() => void register("create")}>
            Create a new candidate anyway
          </Button>
        </div>
      ) : (
        <Button type="button" className="mt-5" disabled={saving} onClick={() => void checkDuplicates()}>
          {saving ? "Saving…" : "Register candidate"}
        </Button>
      )}
    </aside>
  );
}

function Field({
  label,
  value,
  onChange,
  disabled = false,
  required = false,
  error,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  required?: boolean;
  error?: string;
}) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">
        {label}
        {required ? <span className="text-destructive"> *</span> : null}
      </span>
      <input
        value={value}
        disabled={disabled}
        aria-invalid={error ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
        className={`h-9 rounded-lg border bg-background px-3 disabled:opacity-50 ${error ? "border-destructive" : ""}`}
      />
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (checked: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm">
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

function SkillField({
  skills,
  disabled,
  error,
  onChange,
}: {
  skills: string[];
  disabled: boolean;
  error?: string;
  onChange: (skills: string[]) => void;
}) {
  const [entry, setEntry] = useState("");

  function addSkills(raw: string) {
    const incoming = raw
      .split(",")
      .map((skill) => skill.trim().replace(/\s+/g, " "))
      .filter(Boolean);
    const next = [...skills];
    for (const skill of incoming) {
      if (!next.some((item) => item.toLowerCase() === skill.toLowerCase())) {
        next.push(skill);
      }
    }
    onChange(next);
    setEntry("");
  }

  return (
    <div className="grid gap-2 text-sm">
      <span className="font-medium">Skills <span className="text-destructive">*</span></span>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
      <p className="text-xs text-muted-foreground">Each skill is stored as its own item.</p>
      <div className="flex flex-wrap gap-2">
        {skills.map((skill) => (
          <span key={skill} className="inline-flex items-center gap-1 rounded-full border bg-muted px-2.5 py-1 text-xs">
            {skill}
            <button
              type="button"
              className="text-muted-foreground"
              aria-label={`Remove ${skill}`}
              onClick={() => onChange(skills.filter((item) => item !== skill))}
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <div className="flex gap-2">
        <input
          value={entry}
          placeholder="Add a skill"
          disabled={disabled}
          onChange={(event) => setEntry(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addSkills(entry);
            }
          }}
          className="h-9 min-w-0 flex-1 rounded-lg border bg-background px-3"
        />
        <Button type="button" variant="outline" disabled={disabled} onClick={() => addSkills(entry)}>
          Add
        </Button>
      </div>
    </div>
  );
}

function EducationField({
  entries,
  disabled,
  error,
  onChange,
}: {
  entries: EducationDraft[];
  disabled: boolean;
  error?: string;
  onChange: (entries: EducationDraft[]) => void;
}) {
  const rows = entries.length > 0 ? entries : [{ qualification: "", institution: "", year: "" }];

  function update(index: number, field: keyof EducationDraft, value: string) {
    onChange(rows.map((entry, entryIndex) => (entryIndex === index ? { ...entry, [field]: value } : entry)));
  }

  return (
    <div className="grid gap-2 text-sm">
      <span className="font-medium">Education <span className="text-destructive">*</span></span>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}
      {rows.map((entry, index) => (
        <div key={index} className="grid gap-2">
          <input value={entry.qualification} disabled={disabled} placeholder="Qualification" onChange={(event) => update(index, "qualification", event.target.value)} className="h-9 rounded-lg border bg-background px-3 disabled:opacity-50" />
          <input value={entry.institution} disabled={disabled} placeholder="Institution" onChange={(event) => update(index, "institution", event.target.value)} className="h-9 rounded-lg border bg-background px-3 disabled:opacity-50" />
          <input value={entry.year} disabled={disabled} placeholder="Graduation year" onChange={(event) => update(index, "year", event.target.value)} className="h-9 rounded-lg border bg-background px-3 disabled:opacity-50" />
        </div>
      ))}
      <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange([...rows, { qualification: "", institution: "", year: "" }])}>
        Add qualification
      </Button>
    </div>
  );
}

function payloadFromDraft(draft: ReviewDraft, pendingUploadId: string) {
  const experience = draft.experienceYears.trim();
  return {
    pendingUploadId,
    fullName: draft.fullName,
    emails: draft.email.trim() ? [draft.email] : [],
    phones: [draft.phone1, draft.phone2].filter((phone) => phone.trim()),
    location: draft.location,
    locationNotProvided: draft.locationNotProvided,
    pincode: draft.pincode,
    designation: draft.designation,
    designationNotProvided: draft.designationNotProvided,
    experienceYears: draft.experienceNotProvided || experience === "" ? null : Number(experience),
    experienceNotProvided: draft.experienceNotProvided,
    company: draft.company,
    previousCompanies: draft.previousCompanies.split(",").map((item) => item.trim()).filter(Boolean),
    skills: draft.skills,
    skillsNotProvided: draft.skillsNotProvided,
    education: draft.education
      .filter((entry) => entry.qualification.trim())
      .map((entry) => ({
        qualification: entry.qualification,
        institution: entry.institution || undefined,
        graduationYear: /^\d{4}$/.test(entry.year) ? Number(entry.year) : undefined,
      })),
    educationNotProvided: draft.educationNotProvided,
    source: draft.source,
    notes: draft.notes,
  };
}

async function persistSkills(
  pendingUploadId: string | null,
  skills: string[],
  onError: (message: string | null) => void,
) {
  if (!pendingUploadId) {
    return;
  }

  const response = await fetch(`/api/resumes/${pendingUploadId}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ skills }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    onError(body?.error ?? "The skills could not be saved.");
  }
}

function draftFromExtraction(result: ExtractionResult): ReviewDraft {
  const education = result.education.map((entry) => ({
    qualification: entry.qualification,
    institution: entry.institution ?? "",
    year: entry.year ?? "",
  }));

  return {
    ...emptyDraft,
    fullName: result.fullName.value ?? "",
    email: result.email.value ?? "",
    phone1: result.phones[0]?.e164 ?? "",
    phone2: result.phones[1]?.e164 ?? "",
    location: result.currentLocation.value ?? "",
    pincode: result.pincode.value ?? "",
    designation: result.currentDesignation.value ?? "",
    company: result.currentCompany.value ?? "",
    skills: result.skills,
    education: education.length > 0 ? education : emptyDraft.education,
    experienceYears: result.experienceYears.value == null ? "" : String(result.experienceYears.value),
  };
}

function fieldForProblem(problem: string) {
  if (problem.startsWith("Full name")) return "fullName";
  if (problem.startsWith("Enter a real email") || problem.startsWith("Add an email")) return "email";
  if (problem.includes("phone")) return "phone1";
  if (problem.includes("location")) return "location";
  if (problem.startsWith("Pincode")) return "pincode";
  if (problem.includes("designation")) return "designation";
  if (problem.includes("Experience") || problem.includes("experience")) return "experienceYears";
  if (problem.includes("skill")) return "skills";
  if (problem.includes("qualification") || problem.includes("education")) return "education";
  if (problem.includes("came from")) return "source";
  return null;
}

function problemFor(problems: string[], field: string) {
  return problems.find((problem) => fieldForProblem(problem) === field);
}

function noteForStatus(status: string | undefined) {
  if (status === "no_text") {
    return "No readable text was found, so the form is empty.";
  }
  if (status === "failed") {
    return "The file is stored, but the text could not be parsed.";
  }
  if (status === "partial") {
    return "Only some fields could be read from the resume.";
  }
  return "These fields were read from the resume.";
}
