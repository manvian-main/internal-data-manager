"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { CANDIDATE_SOURCES, CANDIDATE_STATUSES, type CandidateSource, type CandidateStatus } from "@/modules/candidates/candidate-options";

type EditorCandidate = {
  id: string;
  fullName: string;
  emails: string[];
  phones: Array<{ e164?: string }>;
  city?: string;
  locationNotProvided: boolean;
  pincode?: string;
  designation: string;
  designationNotProvided: boolean;
  company?: string;
  previousCompanies: string[];
  experienceYears: number | null;
  experienceNotProvided: boolean;
  skills: string[];
  skillsNotProvided: boolean;
  education: Array<{ qualification: string; institution?: string; graduationYear?: number }>;
  educationNotProvided: boolean;
  source: CandidateSource;
  status: CandidateStatus;
  notes?: string;
};

export function CandidateEditor({ candidate }: { candidate: EditorCandidate }) {
  const router = useRouter();
  const [fullName, setFullName] = useState(candidate.fullName);
  const [email, setEmail] = useState(candidate.emails[0] ?? "");
  const [phone1, setPhone1] = useState(candidate.phones[0]?.e164 ?? "");
  const [phone2, setPhone2] = useState(candidate.phones[1]?.e164 ?? "");
  const [location, setLocation] = useState(candidate.city ?? "");
  const [locationNotProvided, setLocationNotProvided] = useState(candidate.locationNotProvided);
  const [pincode, setPincode] = useState(candidate.pincode ?? "");
  const [designation, setDesignation] = useState(candidate.designation);
  const [designationNotProvided, setDesignationNotProvided] = useState(candidate.designationNotProvided);
  const [company, setCompany] = useState(candidate.company ?? "");
  const [previousCompanies, setPreviousCompanies] = useState(candidate.previousCompanies.join(", "));
  const [experienceYears, setExperienceYears] = useState(candidate.experienceYears == null ? "" : String(candidate.experienceYears));
  const [experienceNotProvided, setExperienceNotProvided] = useState(candidate.experienceNotProvided);
  const [skills, setSkills] = useState(candidate.skills.join(", "));
  const [skillsNotProvided, setSkillsNotProvided] = useState(candidate.skillsNotProvided);
  const [qualification, setQualification] = useState(candidate.education[0]?.qualification ?? "");
  const [institution, setInstitution] = useState(candidate.education[0]?.institution ?? "");
  const [year, setYear] = useState(candidate.education[0]?.graduationYear ? String(candidate.education[0].graduationYear) : "");
  const [educationNotProvided, setEducationNotProvided] = useState(candidate.educationNotProvided);
  const [source, setSource] = useState(candidate.source);
  const [status, setStatus] = useState(candidate.status);
  const [notes, setNotes] = useState(candidate.notes ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setMessage(null);
    const experience = experienceYears.trim();
    const response = await fetch(`/api/candidates/${candidate.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        emails: email.trim() ? [email] : [],
        phones: [phone1, phone2].filter((phone) => phone.trim()),
        location,
        locationNotProvided,
        pincode,
        designation,
        designationNotProvided,
        company,
        previousCompanies: previousCompanies.split(",").map((item) => item.trim()).filter(Boolean),
        experienceYears: experienceNotProvided || experience === "" ? null : Number(experience),
        experienceNotProvided,
        skills: skills.split(",").map((item) => item.trim()).filter(Boolean),
        skillsNotProvided,
        education: qualification.trim()
          ? [{ qualification, institution: institution || undefined, graduationYear: /^\d{4}$/.test(year) ? Number(year) : undefined }]
          : [],
        educationNotProvided,
        source,
        status,
        notes,
      }),
    });
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    setSaving(false);
    if (!response.ok) {
      setMessage(body?.error ?? "The candidate could not be updated.");
      return;
    }
    setMessage("Saved.");
    router.refresh();
  }

  return (
    <form
      className="grid gap-x-4 gap-y-3 md:grid-cols-2"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
    >
      <Field label="Full name" value={fullName} onChange={setFullName} />
      <Field label="Email" value={email} onChange={setEmail} />
      <Field label="Phone 1" value={phone1} onChange={setPhone1} />
      <Field label="Phone 2" value={phone2} onChange={setPhone2} />
      <Field label="Current location" value={location} onChange={setLocation} disabled={locationNotProvided} />
      <Check label="Location was not in the resume" checked={locationNotProvided} onChange={setLocationNotProvided} />
      <Field label="Pincode" value={pincode} onChange={setPincode} />
      <Field label="Current designation" value={designation} onChange={setDesignation} disabled={designationNotProvided} />
      <Check label="Designation was not in the resume" checked={designationNotProvided} onChange={setDesignationNotProvided} />
      <Field label="Current company" value={company} onChange={setCompany} />
      <Field label="Previous companies" value={previousCompanies} onChange={setPreviousCompanies} />
      <Field label="Experience (years)" value={experienceYears} onChange={setExperienceYears} disabled={experienceNotProvided} />
      <Check label="Experience was not in the resume" checked={experienceNotProvided} onChange={setExperienceNotProvided} />
      <Field label="Skills" value={skills} onChange={setSkills} disabled={skillsNotProvided} />
      <Check label="No skills were listed" checked={skillsNotProvided} onChange={setSkillsNotProvided} />
      <Field label="Qualification" value={qualification} onChange={setQualification} disabled={educationNotProvided} />
      <Field label="Institution" value={institution} onChange={setInstitution} disabled={educationNotProvided} />
      <Field label="Graduation year" value={year} onChange={setYear} disabled={educationNotProvided} />
      <Check label="Education was not in the resume" checked={educationNotProvided} onChange={setEducationNotProvided} />
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Source</span>
        <select value={source} onChange={(event) => setSource(event.target.value as EditorCandidate["source"])} className="h-9 rounded-lg border bg-background px-3">
          {CANDIDATE_SOURCES.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm">
        <span className="font-medium">Status</span>
        <select value={status} onChange={(event) => setStatus(event.target.value as EditorCandidate["status"])} className="h-9 rounded-lg border bg-background px-3">
          {CANDIDATE_STATUSES.map((item) => (
            <option key={item.value} value={item.value}>{item.label}</option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm md:col-span-2">
        <span className="font-medium">Notes</span>
        <textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="min-h-20 rounded-lg border bg-background px-3 py-2" />
      </label>
      <div className="flex items-center gap-3 md:col-span-2">
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : "Save changes"}</Button>
        {message ? <p className={message === "Saved." ? "text-sm text-muted-foreground" : "text-sm text-destructive"}>{message}</p> : null}
      </div>
    </form>
  );
}

function Field({ label, value, onChange, disabled = false }: { label: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  return (
    <label className="grid gap-1 text-sm">
      <span className="font-medium">{label}</span>
      <input value={value} disabled={disabled} onChange={(event) => onChange(event.target.value)} className="h-9 rounded-lg border bg-background px-3 disabled:opacity-50" />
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
