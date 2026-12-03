import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/legal/legal-document";

export const metadata: Metadata = {
  title: "Privacy Policy · Resume Repository",
  description: "How Resume Repository handles recruiter accounts, candidate records, and resume files.",
};

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy">
      <LegalSection title="Who operates this application">
        <p>
          Manvian operates Resume Repository, an internal tool for its recruitment team. It is not a
          public job board. Only people on the recruitment allowlist can sign in.
        </p>
      </LegalSection>
      <LegalSection title="Google sign-in">
        <p>
          Recruiters sign in with Google. From that sign-in, the application receives the Google
          account name, email address, and basic profile, and stores the name, email address, role,
          and whether the account is active. The email address is checked against the allowlist on
          the server. A Google account that is not on the allowlist is not given access.
        </p>
      </LegalSection>
      <LegalSection title="Candidate and resume data">
        <p>
          Recruiters upload PDF and DOCX resumes and record candidate details: name, email address,
          phone number, location, designation, experience, skills, education, current and previous
          companies, source, notes, and a history of recruitment interactions. The application
          extracts text from the file to prefill those fields. A recruiter reviews the fields before
          a candidate record is saved. An audit entry records which recruiter created or changed a
          candidate, attached a resume, or downloaded a file.
        </p>
      </LegalSection>
      <LegalSection title="Google Drive">
        <p>
          Resume files are stored in a private Google Drive folder belonging to the operator’s
          storage account. The application requests the Google scope{" "}
          <span className="font-mono text-xs">https://www.googleapis.com/auth/drive.file</span>,
          which lets it create files and read only the files it created. It does not request access
          to the rest of that Drive. Files are not shared publicly. A download is served only after
          the server confirms the requester is an active recruiter.
        </p>
      </LegalSection>
      <LegalSection title="How the data is used">
        <p>
          Account data is used to sign recruiters in and to record who performed an action.
          Candidate and resume data is used to receive, review, search, and manage applications for
          Manvian’s own hiring. The application does not sell personal information, does not use it
          for advertising, and does not use it to train machine-learning models.
        </p>
      </LegalSection>
      <LegalSection title="Google API Limited Use">
        <p>
          Use and transfer of information received from Google APIs adheres to the{" "}
          <a
            className="text-primary"
            href="https://developers.google.com/terms/api-services-user-data-policy"
          >
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. Google user data is used only to provide the
          sign-in and resume-storage features described on this page.
        </p>
      </LegalSection>
      <LegalSection title="Where data is stored">
        <p>
          Candidate records and account records are stored in MongoDB Atlas. Resume files are stored
          in Google Drive. The Drive refresh token is encrypted before it is stored. Resume contents,
          access tokens, refresh tokens, and upload addresses are not written to application logs.
        </p>
      </LegalSection>
      <LegalSection title="Retention">
        <p>
          A resume upload that is not registered as a candidate expires after 24 hours. A registered
          candidate record and its resume file are kept for recruitment use until the operator
          deletes them from the database and from Drive.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Privacy requests go to the support email address shown on this application’s Google
          consent screen. Include the candidate or recruiter email address the request is about.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
