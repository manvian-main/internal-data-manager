import { Suspense } from "react";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { candidateListHref, hasCandidateFilters, parseCandidateListQuery } from "@/modules/candidates/candidate-query";
import { CANDIDATE_SOURCES, CANDIDATE_STATUSES } from "@/modules/candidates/candidate-options";
import { listCandidates } from "@/modules/candidates/candidate.service";
import type { CandidateRecord } from "@/modules/candidates/candidate.model";
import { requireCurrentUser } from "@/modules/auth/current-user";

export default function DashboardPage({ searchParams }: PageProps<"/dashboard">) {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardContent searchParams={searchParams} />
    </Suspense>
  );
}

async function DashboardContent({ searchParams }: { searchParams: PageProps<"/dashboard">["searchParams"] }) {
  const user = await requireCurrentUser();
  const params = await searchParams;
  const query = parseCandidateListQuery(params);
  const result = await listCandidates(query);
  const filtered = hasCandidateFilters(query);
  const firstName = user.name.split(" ")[0] || user.name;

  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-8">
      <div>
        <h1 className="text-3xl font-medium tracking-tight">Hello, {firstName}</h1>
        <p className="mt-2 text-muted-foreground">
          {result.total} {filtered ? "matching" : "registered"} candidate{result.total === 1 ? "" : "s"}.
        </p>
      </div>

      <form action="/dashboard" className="grid gap-3 rounded-xl border bg-card p-4 md:grid-cols-4">
        <label className="grid gap-1 text-sm md:col-span-2">
          <span className="font-medium">Search</span>
          <input name="q" defaultValue={query.q} placeholder="Name, email, phone, or company" className="h-9 rounded-lg border bg-background px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Sort</span>
          <select name="sortBy" defaultValue={query.sortBy} className="h-9 rounded-lg border bg-background px-3">
            <option value="createdAt">Recently added</option>
            <option value="fullName">Name</option>
            <option value="experience">Experience</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Order</span>
          <select name="sortOrder" defaultValue={query.sortOrder} className="h-9 rounded-lg border bg-background px-3">
            <option value="desc">Descending</option>
            <option value="asc">Ascending</option>
          </select>
        </label>
        <FilterField name="designation" label="Designation" defaultValue={query.designation} />
        <FilterField name="city" label="City" defaultValue={query.city} />
        <FilterField name="company" label="Company" defaultValue={query.company} />
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Min experience</span>
          <input name="minExperience" type="number" min={0} max={60} defaultValue={query.minExperience ?? ""} placeholder="Years" className="h-9 rounded-lg border bg-background px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Max experience</span>
          <input name="maxExperience" type="number" min={0} max={60} defaultValue={query.maxExperience ?? ""} placeholder="Years" className="h-9 rounded-lg border bg-background px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Status</span>
          <select name="status" defaultValue={query.status ?? ""} className="h-9 rounded-lg border bg-background px-3">
            <option value="">Any status</option>
            {CANDIDATE_STATUSES.map((status) => (
              <option key={status.value} value={status.value}>{status.label}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm md:col-span-2">
          <span className="font-medium">Skills</span>
          <input name="skills" defaultValue={query.skills.join(", ")} placeholder="React, Node.js" className="h-9 rounded-lg border bg-background px-3" />
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Skill match</span>
          <select name="skillMode" defaultValue={query.skillMode} className="h-9 rounded-lg border bg-background px-3">
            <option value="any">Any skill</option>
            <option value="all">Every skill</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          <span className="font-medium">Source</span>
          <select name="source" defaultValue={query.source ?? ""} className="h-9 rounded-lg border bg-background px-3">
            <option value="">Any source</option>
            {CANDIDATE_SOURCES.map((source) => (
              <option key={source.value} value={source.value}>{source.label}</option>
            ))}
          </select>
        </label>
        <div className="flex items-end gap-3 md:col-span-4">
          <button type="submit" className="h-9 rounded-lg bg-primary px-3 text-sm font-medium text-primary-foreground">
            Search
          </button>
          {filtered ? <Link href="/dashboard" className="text-sm text-primary">Clear filters</Link> : null}
        </div>
      </form>

      {result.candidates.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {filtered ? "No candidates match these filters." : "No candidates yet. Add a resume to register the first one."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border bg-card">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b text-xs tracking-wide text-muted-foreground uppercase">
              <tr>
                <th className="px-4 py-3 font-medium">Name</th>
                <th className="px-4 py-3 font-medium">Designation</th>
                <th className="px-4 py-3 font-medium">Location</th>
                <th className="px-4 py-3 font-medium">Contact</th>
                <th className="px-4 py-3 font-medium">Experience</th>
                <th className="px-4 py-3 font-medium">Status</th>
                <th className="px-4 py-3 font-medium" />
              </tr>
            </thead>
            <tbody>
              {result.candidates.map((candidate) => (
                <tr key={candidate.id} className="border-b last:border-b-0">
                  <td className="px-4 py-3 font-medium">{candidate.fullName}</td>
                  <td className="px-4 py-3">{candidate.designationNotProvided ? "Not provided" : candidate.designation || "—"}</td>
                  <td className="px-4 py-3">{candidate.locationNotProvided ? "Not provided" : candidate.city || "—"}</td>
                  <td className="px-4 py-3">{contact(candidate)}</td>
                  <td className="px-4 py-3">{experience(candidate)}</td>
                  <td className="px-4 py-3 capitalize">{CANDIDATE_STATUSES.find((item) => item.value === candidate.status)?.label ?? candidate.status}</td>
                  <td className="px-4 py-3 text-right">
                    <Link href={`/candidates/${candidate.id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>
                      View
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex gap-4 text-sm">
        {result.page > 1 ? <Link href={candidateListHref(query, result.page - 1)}>Previous</Link> : null}
        {result.page * result.limit < result.total ? <Link href={candidateListHref(query, result.page + 1)}>Next</Link> : null}
      </div>
    </main>
  );
}

function FilterField({ name, label, defaultValue }: { name: string; label: string; defaultValue: string }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input name={name} defaultValue={defaultValue} className="h-9 rounded-lg border bg-background px-3" />
    </label>
  );
}

function contact(candidate: CandidateRecord) {
  return candidate.emails[0] || candidate.phones.find((phone) => phone.e164)?.e164 || "—";
}

function experience(candidate: CandidateRecord) {
  if (candidate.experienceNotProvided || candidate.experienceYears == null) {
    return "—";
  }
  return `${candidate.experienceYears} years`;
}

function DashboardFallback() {
  return (
    <main className="mx-auto w-full max-w-6xl px-6 py-8 text-sm text-muted-foreground">
      Loading your workspace…
    </main>
  );
}
