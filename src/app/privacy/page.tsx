import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/legal/legal-document";
import { applicationName, productName } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Privacy Policy · ${applicationName}`,
  description: `What ${applicationName} collects, how ${productName} uses it, and how to request deletion.`,
};

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy">
      <p>
        This policy describes the personal information collected by {applicationName} through{" "}
        {productName}. {applicationName} is an internal recruitment application operated by Manvian.
        It is not a public job board. Read this page before connecting a Google account.
      </p>
      <LegalSection title="Information collected from people who sign in">
        <p>When a person chooses Google sign-in, Google sends {applicationName} the following:</p>
        <ul className="list-disc pl-5">
          <li>The Google account name.</li>
          <li>The Google account email address.</li>
          <li>The basic Google profile associated with that account.</li>
        </ul>
        <p>
          The application stores the name, email address, role (administrator or recruiter), and
          whether the account is active. It compares the email address with the recruitment
          allowlist. An email address that is not on the allowlist is refused and is not given a
          candidate record or a resume file.
        </p>
      </LegalSection>
      <LegalSection title="Information collected about candidates">
        <p>A signed-in recruiter may upload a PDF or DOCX resume and save a candidate record. That record can contain:</p>
        <ul className="list-disc pl-5">
          <li>The original resume file.</li>
          <li>Text extracted from the file, including name, email address, and phone number when they are present.</li>
          <li>Location, designation, years of experience, skills, and education.</li>
          <li>Current company, previous companies, application source, and recruiter notes.</li>
          <li>A history of calls, emails, interviews, and other recruitment interactions.</li>
          <li>The recruiter who created or changed the record, and the time of that action.</li>
        </ul>
        <p>
          Extraction only prefills the review form. A recruiter checks the fields before the
          candidate is saved. The application does not buy candidate lists and does not collect data
          from people browsing this website.
        </p>
      </LegalSection>
      <LegalSection title="How the information is used">
        <p>{applicationName} uses the information only for Manvian’s own hiring work:</p>
        <ul className="list-disc pl-5">
          <li>To confirm that a Google account is allowed to sign in.</li>
          <li>To show the recruiter’s name on records that person creates or changes.</li>
          <li>To store, search, and review candidates and their resumes.</li>
          <li>To keep an audit of candidate changes, resume downloads, and recruitment interactions.</li>
        </ul>
        <p>
          The information is not sold. It is not used for advertising, and it is not used to train
          machine-learning models. Google user data is not used to build a profile for any purpose
          other than the sign-in and resume-storage features on this page.
        </p>
      </LegalSection>
      <LegalSection title="Google Drive">
        <p>
          Resume files are stored in a private Google Drive folder owned by the storage account
          configured for {applicationName}. The only Drive scope requested is{" "}
          <span className="font-mono text-xs">https://www.googleapis.com/auth/drive.file</span>.
          That scope allows the application to create files and to read files it created. It does
          not grant access to other files in that Google account. Resume files are not shared with
          the public. A download is sent only after the server confirms the requester is an active
          member of the recruitment team.
        </p>
      </LegalSection>
      <LegalSection title="Who the information is shared with">
        <p>Personal information is shared only with the services that run the application:</p>
        <ul className="list-disc pl-5">
          <li>Google, to sign recruiters in and to store resume files in Drive.</li>
          <li>MongoDB Atlas, which hosts the database of accounts, candidates, and audit events.</li>
          <li>The hosting provider that serves this website.</li>
        </ul>
        <p>
          Signed-in recruiters and administrators can view candidate records as part of their work.
          {applicationName} does not share candidate information with advertisers, data brokers, or
          other employers.
        </p>
      </LegalSection>
      <LegalSection title="Google API Limited Use">
        <p>
          {applicationName}’s use and transfer of information received from Google APIs adheres to
          the{" "}
          <a className="text-primary" href="https://developers.google.com/terms/api-services-user-data-policy">
            Google API Services User Data Policy
          </a>
          , including the Limited Use requirements. Google user data is used only to provide or
          improve the user-facing features described in this policy. It is not transferred to others
          except as needed to provide those features, to comply with the law, or as part of a merger
          or acquisition with notice to users.
        </p>
      </LegalSection>
      <LegalSection title="Cookies and sessions">
        <p>
          After a successful sign-in, the application stores a session cookie so the recruiter stays
          signed in. The public pages, including this policy, do not require an account and do not
          use an advertising or analytics cookie.
        </p>
      </LegalSection>
      <LegalSection title="How long information is kept">
        <p>
          A resume upload that is never registered as a candidate is deleted automatically after 24
          hours. A registered candidate record, its resume file, interaction history, and audit
          events are kept for as long as Manvian needs them for recruitment. They are deleted from
          the database and from Google Drive when the operator removes that candidate.
        </p>
      </LegalSection>
      <LegalSection title="Security">
        <p>
          Resume files stay private in Google Drive. The Drive refresh token is encrypted before it
          is stored. Access tokens, refresh tokens, resume contents, and upload addresses are not
          written to application logs. Every candidate page and file download checks that the
          requester is signed in and active.
        </p>
      </LegalSection>
      <LegalSection title="Correction and deletion">
        <p>
          A candidate or recruiter can ask {applicationName} to correct or delete personal
          information held in {productName}. Send the request to the user-support email published on
          the Google consent screen for {applicationName}. Include the email address the request is
          about. Manvian will delete the candidate record and the stored resume file when the
          request is valid and no legal duty requires the record to be kept.
        </p>
      </LegalSection>
      <LegalSection title="Children">
        <p>This application is for adult recruiters. It is not directed at children.</p>
      </LegalSection>
      <LegalSection title="Changes to this policy">
        <p>
          {applicationName} may update this policy by publishing a new version at this address. The
          effective date at the top of the page changes when that happens.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
