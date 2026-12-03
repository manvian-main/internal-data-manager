import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CandidateEditor } from "@/components/candidates/candidate-editor";
import { InteractionForm, RemoveInteraction } from "@/components/candidates/interaction-form";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { listCandidateAudit } from "@/modules/audit/audit.service";
import { requireCurrentUser } from "@/modules/auth/current-user";
import { CANDIDATE_SOURCES, CANDIDATE_STATUSES } from "@/modules/candidates/candidate-options";
import { CandidateServiceError, findStoredDuplicates, getCandidate } from "@/modules/candidates/candidate.service";
import type { CandidateRecord } from "@/modules/candidates/candidate.model";
import { describeMatchReason } from "@/modules/candidates/duplicate-match";
import { listInteractions } from "@/modules/interactions/interaction.service";
import { findUserById } from "@/modules/users/user.repository";

export default function CandidatePage({ params }: PageProps<"/candidates/[candidateId]">) {
  return (
    <Suspense fallback={<CandidateFallback />}>
      <CandidateDetail params={params} />
    </Suspense>
  );
}

async function CandidateDetail({ params }: { params: PageProps<"/candidates/[candidateId]">["params"] }) {
  const { candidateId } = await params;
  let result: Awaited<ReturnType<typeof getCandidate>>;
  try {
    result = await getCandidate(candidateId);
  } catch (error) {
    if (error instanceof CandidateServiceError && error.status === 404) {
      notFound();
    }
    throw error;
  }
  const { candidate, resumes } = result;
  const viewer = await requireCurrentUser();
  const [matches, interactions, audit] = await Promise.all([
    findStoredDuplicates(candidateId),
    listInteractions(candidateId),
    listCandidateAudit(candidateId),
  ]);
  const [createdBy, updatedBy] = await Promise.all([
    findUserById(candidate.createdBy),
    findUserById(candidate.updatedBy),
  ]);
  const people = new Map<string, string>();
  for (const person of [createdBy, updatedBy]) {
    if (person) people.set(person.id, person.name);
  }
  await Promise.all(
    [...new Set([...interactions.map((item) => item.createdBy), ...audit.map((item) => item.actorId)])].map(async (id) => {
      if (!people.has(id)) {
        const person = await findUserById(id);
        if (person) people.set(id, person.name);
      }
    }),
  );
  const source = CANDIDATE_SOURCES.find((item) => item.value === candidate.source)?.label ?? candidate.source;
  const status = CANDIDATE_STATUSES.find((item) => item.value === candidate.status)?.label ?? candidate.status;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8">
      <div>
        <Link href="/dashboard" className="text-sm text-muted-foreground">
          Dashboard
        </Link>
        <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-medium tracking-tight">{candidate.fullName}</h1>
            <p className="mt-2 text-muted-foreground">{headline(candidate)}</p>
            <p className="mt-1 text-sm text-muted-foreground">{contactLine(candidate)}</p>
          </div>
          <span className="rounded-full border bg-card px-3 py-1 text-sm">{status}</span>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.9fr)] lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle>Profile</CardTitle>
            <CardDescription>
              Added by {createdBy?.name ?? "a recruiter"}. Last updated by {updatedBy?.name ?? "a recruiter"}.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-5">
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Skills</p>
              {candidate.skillsNotProvided || candidate.skills.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">No skills listed.</p>
              ) : (
                <div className="mt-2 flex flex-wrap gap-2">
                  {candidate.skills.map((skill) => (
                    <span key={skill} className="rounded-full border bg-muted px-2.5 py-1 text-xs">
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Fact label="Current company" value={candidate.company || "Not recorded"} />
              <Fact label="Previous companies" value={candidate.previousCompanies.join(", ") || "Not recorded"} />
              <Fact label="Source" value={source} />
              <Fact label="Pincode" value={candidate.pincode || "Not recorded"} />
            </div>
            <div>
              <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Education</p>
              {candidate.educationNotProvided || candidate.education.length === 0 ? (
                <p className="mt-2 text-sm text-muted-foreground">Not provided in the resume.</p>
              ) : (
                <ul className="mt-2 grid gap-2">
                  {candidate.education.map((entry) => (
                    <li key={`${entry.qualification}-${entry.graduationYear ?? ""}`} className="text-sm">
                      <span className="font-medium">{entry.qualification}</span>
                      {entry.institution ? <span className="text-muted-foreground"> · {entry.institution}</span> : null}
                      {entry.graduationYear ? <span className="text-muted-foreground"> · {entry.graduationYear}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {candidate.notes ? (
              <div>
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">Notes</p>
                <p className="mt-2 text-sm whitespace-pre-wrap">{candidate.notes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <div className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Resumes</CardTitle>
              <CardDescription>Each upload stays attached to this person as its own version.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3">
              {resumes.map((resume) => (
                <div key={resume.id} className="flex items-center justify-between gap-3 rounded-lg border px-3 py-3">
                  <div>
                    <p className="text-sm font-medium">{resume.storage.originalFilename}</p>
                    <p className="text-xs text-muted-foreground">
                      Version {resume.version}
                      {resume.isLatest ? " · latest" : ""}
                    </p>
                  </div>
                  <a className={buttonVariants({ variant: "outline", size: "sm" })} href={`/api/resumes/${resume.id}/download`}>
                    Download
                  </a>
                </div>
              ))}
              <Link href="/resumes/new" className="text-sm text-primary">
                Upload another resume
              </Link>
            </CardContent>
          </Card>

          {matches.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>Possible matches</CardTitle>
                <CardDescription>These records share a name, contact, or file. Nothing is merged automatically.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2">
                {matches.map((match) => (
                  <Link key={match.candidateId} href={`/candidates/${match.candidateId}`} className="rounded-lg border px-3 py-2 text-sm">
                    <span className="font-medium">{match.fullName}</span>
                    <span className="mt-1 block text-muted-foreground">{match.reasons.map(describeMatchReason).join(", ")}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Interactions</CardTitle>
          <CardDescription>Calls, emails, interviews, and other contact with this person.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5">
          {interactions.length === 0 ? <p className="text-sm text-muted-foreground">No interactions yet.</p> : null}
          <ol className="grid gap-3">
            {interactions.map((interaction) => (
              <li key={interaction.id} className="rounded-lg border px-3 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium">
                      {interactionLabel(interaction.type)}
                      {interaction.subject ? ` · ${interaction.subject}` : ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatWhen(interaction.occurredAt)} · {people.get(interaction.createdBy) ?? "A recruiter"}
                    </p>
                  </div>
                  {viewer.role === "admin" ? <RemoveInteraction interactionId={interaction.id} /> : null}
                </div>
                <p className="mt-2 text-sm">{interaction.notes}</p>
                {interaction.outcome ? <p className="mt-1 text-sm text-muted-foreground">Outcome: {interaction.outcome}</p> : null}
              </li>
            ))}
          </ol>
          <InteractionForm candidateId={candidate.id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>History</CardTitle>
          <CardDescription>Who registered, edited, downloaded, or recorded contact.</CardDescription>
        </CardHeader>
        <CardContent>
          {audit.length === 0 ? (
            <p className="text-sm text-muted-foreground">No history yet.</p>
          ) : (
            <ul className="grid gap-2">
              {audit.map((event) => (
                <li key={event.id} className="text-sm">
                  <span>{event.summary}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    {people.get(event.actorId) ?? "A recruiter"} · {formatWhen(event.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Edit record</CardTitle>
          <CardDescription>Changes here update the candidate. They do not replace the stored resume file.</CardDescription>
        </CardHeader>
        <CardContent>
          <CandidateEditor
            candidate={{
              id: candidate.id,
              fullName: candidate.fullName,
              emails: candidate.emails,
              phones: candidate.phones,
              city: candidate.city,
              locationNotProvided: candidate.locationNotProvided,
              pincode: candidate.pincode,
              designation: candidate.designation,
              designationNotProvided: candidate.designationNotProvided,
              company: candidate.company,
              previousCompanies: candidate.previousCompanies,
              experienceYears: candidate.experienceYears,
              experienceNotProvided: candidate.experienceNotProvided,
              skills: candidate.skills,
              skillsNotProvided: candidate.skillsNotProvided,
              education: candidate.education,
              educationNotProvided: candidate.educationNotProvided,
              source: candidate.source,
              status: candidate.status,
              notes: candidate.notes,
            }}
          />
        </CardContent>
      </Card>
    </main>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{label}</p>
      <p className="mt-1 text-sm">{value}</p>
    </div>
  );
}

function headline(candidate: CandidateRecord) {
  const designation = candidate.designationNotProvided ? "Designation not provided" : candidate.designation;
  const location = candidate.locationNotProvided ? "Location not provided" : candidate.city || "Location not recorded";
  const experience = candidate.experienceNotProvided
    ? "Experience not provided"
    : candidate.experienceYears == null
      ? "Experience not recorded"
      : `${candidate.experienceYears} years`;
  return [designation, location, experience].join(" · ");
}

function contactLine(candidate: CandidateRecord) {
  const phones = candidate.phones.flatMap((phone) => (phone.e164 ? [phone.e164] : []));
  return [...candidate.emails, ...phones].join(" · ") || "No email or phone recorded";
}

function interactionLabel(type: string) {
  return type.replaceAll("_", " ").replace(/^\w/, (letter) => letter.toUpperCase());
}

function formatWhen(date: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(date);
}

function CandidateFallback() {
  return <p className="mx-auto w-full max-w-6xl px-6 py-8 text-sm text-muted-foreground">Loading candidate…</p>;
}
