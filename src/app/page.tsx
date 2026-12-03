import Link from "next/link";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { applicationName, productName } from "@/lib/brand";

const description = `${applicationName} is an internal recruitment application. Recruiters sign in with Google, upload resumes, and store those files in a private Google Drive folder.`;

export const metadata: Metadata = {
  title: applicationName,
  description,
  applicationName,
  openGraph: {
    title: applicationName,
    description,
    siteName: applicationName,
  },
};

export default function HomePage() {
  const structuredData = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: applicationName,
    description,
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">{productName}</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight">{applicationName}</h1>
      <p className="mt-4 text-base leading-7">
        {applicationName} provides {productName} for Manvian’s recruitment team. A recruiter signs in
        with a Google account that is on the allowlist, uploads a PDF or DOCX resume, checks the
        candidate details taken from that file, and saves the candidate. The resume file is stored in
        a private Google Drive folder that this application creates. Candidate records stay available
        only to signed-in recruiters.
      </p>
      <div className="mt-8 flex flex-col gap-3 text-sm leading-6">
        <p>
          This page is public. The sign-in page is a separate step for recruiters. Visitors can read
          what the application does, the{" "}
          <Link href="/privacy" className="text-primary">
            Privacy Policy
          </Link>
          , and the{" "}
          <Link href="/terms" className="text-primary">
            Terms of Service
          </Link>{" "}
          without a Google account.
        </p>
        <p>
          {applicationName} does not generate images. {applicationName} does not use Google APIs for
          AI-generated non-consensual intimate imagery (NCII).
        </p>
      </div>
      <div className="mt-8">
        <Link href="/login" className={buttonVariants()}>
          Sign in
        </Link>
      </div>
    </main>
  );
}
