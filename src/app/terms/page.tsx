import type { Metadata } from "next";
import { LegalDocument, LegalSection } from "@/components/legal/legal-document";
import { applicationName, productName } from "@/lib/brand";

export const metadata: Metadata = {
  title: `Terms of Service · ${applicationName}`,
  description: `Terms for using ${productName}, operated by ${applicationName}.`,
};

export default function TermsPage() {
  return (
    <LegalDocument title="Terms of Service">
      <LegalSection title="This is an internal service">
        <p>
          {applicationName} operates {productName} for Manvian’s recruitment team. These terms apply
          to anyone who signs in. The application is not offered to the public.
        </p>
      </LegalSection>
      <LegalSection title="Who may use it">
        <p>
          Access requires a Google account that is on the recruitment allowlist and an active user
          record. Signing in with Google does not by itself grant access. Accounts are personal and
          must not be shared.
        </p>
      </LegalSection>
      <LegalSection title="Acceptable use">
        <p>
          Use the application only for Manvian’s recruitment work. Upload a resume only when you are
          allowed to handle that person’s information for hiring. Do not attempt to reach another
          person’s records outside your role, probe the service, or store the files anywhere other
          than the application’s private Drive.
        </p>
      </LegalSection>
      <LegalSection title="Candidate information">
        <p>
          Candidate records and resume files are Manvian’s recruitment records. Downloading a resume
          does not transfer ownership of the file. You are responsible for the accuracy of the
          fields you save and for the interactions you record.
        </p>
      </LegalSection>
      <LegalSection title="Availability">
        <p>
          The service depends on Google sign-in, Google Drive, and the candidate database. Manvian
          may change, suspend, or withdraw access when an account is deactivated, a storage
          credential is revoked, or the service needs maintenance. The application is provided for
          internal use without a service-level warranty.
        </p>
      </LegalSection>
      <LegalSection title="Changes">
        <p>
          Manvian may update these terms by publishing a new version at this address. Continued use
          after the effective date of a new version is acceptance of that version. These terms are
          governed by the laws of India.
        </p>
      </LegalSection>
      <LegalSection title="Contact">
        <p>
          Questions about these terms go to the support email address shown on this application’s
          Google consent screen.
        </p>
      </LegalSection>
    </LegalDocument>
  );
}
