import Link from "next/link";
import { applicationName } from "@/lib/brand";

export function LegalDocument({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-6 py-12">
      <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">{applicationName}</p>
      <h1 className="mt-2 text-3xl font-medium tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">Effective 3 December 2026</p>
      <div className="mt-8 flex flex-col gap-6 text-sm leading-6 text-foreground">{children}</div>
      <footer className="mt-12 flex gap-4 border-t pt-6 text-sm">
        <Link href="/" className="text-primary">
          Home
        </Link>
        <Link href="/privacy" className="text-primary">
          Privacy Policy
        </Link>
        <Link href="/terms" className="text-primary">
          Terms of Service
        </Link>
        <Link href="/login" className="text-primary">
          Sign in
        </Link>
      </footer>
    </main>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-base font-medium">{title}</h2>
      {children}
    </section>
  );
}
