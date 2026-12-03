import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import type { Metadata } from "next";
import { buttonVariants } from "@/components/ui/button";
import { auth } from "@/lib/auth";
import { applicationName, productName } from "@/lib/brand";
import { inspectEnv } from "@/lib/env";

export const metadata: Metadata = {
  title: applicationName,
  description: `${applicationName} operates ${productName}, an internal tool for receiving, reviewing, and storing resumes.`,
};

export default function HomePage() {
  return (
    <Suspense fallback={<PublicHome />}>
      <HomeGate />
    </Suspense>
  );
}

async function HomeGate() {
  if (inspectEnv().ok) {
    const session = await auth();
    if (session?.user?.id) {
      redirect("/dashboard");
    }
  }

  return <PublicHome />;
}

function PublicHome() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-16">
      <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">{productName}</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight">{applicationName}</h1>
      <p className="mt-4 text-base leading-7 text-muted-foreground">
        {applicationName} is the application named on the Google consent screen. It provides{" "}
        {productName}, a private tool the recruitment team uses to receive resumes, review the
        details taken from those files, and keep candidate records for hiring.
      </p>
      <div className="mt-8 flex flex-col gap-3 text-sm leading-6">
        <p>
          Anyone can read this page. Signing in is limited to Google accounts on the recruitment
          allowlist. A visitor who is not on that list cannot open candidate records or resume files.
        </p>
        <p>
          Recruiters upload PDF and DOCX resumes. The application stores each file in a private
          Google Drive folder and keeps the candidate’s name, contact details, experience, skills,
          education, and recruiter notes in its database. The{" "}
          <Link href="/privacy" className="text-primary">
            Privacy Policy
          </Link>{" "}
          describes what is collected, how it is used, and how to ask for a correction or deletion.
        </p>
      </div>
      <div className="mt-8 flex items-center gap-4">
        <Link href="/login" className={buttonVariants()}>
          Sign in
        </Link>
        <Link href="/terms" className="text-sm text-primary">
          Terms of Service
        </Link>
      </div>
    </main>
  );
}
