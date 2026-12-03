import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { auth } from "@/lib/auth";
import { inspectEnv, type EnvInspection } from "@/lib/env";
import { signInWithGoogle } from "@/modules/auth/actions";

const errorCopy: Record<string, string> = {
  AccessDenied:
    "This Google account is not an active member of the recruitment allowlist.",
  Database: "Sign-in reached Google, but the candidate database could not be reached. Try again.",
  Configuration: "Google sign-in is not configured yet.",
  OAuthSignin: "Google sign-in could not be started.",
  OAuthCallbackError: "Google did not complete sign-in. Try again.",
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<LoginShell inspection={inspectEnv()} errorCode={undefined} />}>
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

async function LoginContent({
  searchParams,
}: {
  searchParams: PageProps<"/login">["searchParams"];
}) {
  const params = await searchParams;
  const errorCode = firstParam(params.error);
  const inspection = inspectEnv();

  if (inspection.ok) {
    const session = await auth();
    if (session?.user?.id) {
      redirect("/dashboard");
    }
  }

  return <LoginShell inspection={inspection} errorCode={errorCode} />;
}

function LoginShell({
  inspection,
  errorCode,
}: {
  inspection: EnvInspection;
  errorCode: string | undefined;
}) {
  return (
    <main className="flex flex-1 items-center justify-center px-6 py-16">
      <Card className="w-full max-w-md">
        <CardHeader>
          <p className="text-xs font-medium tracking-[0.16em] text-primary uppercase">
            Recruitment
          </p>
          <CardTitle className="font-heading text-2xl">Resume Repository</CardTitle>
          <CardDescription>
            Sign in with an approved Google account. Access is checked on the server against the
            recruitment allowlist and the active user record.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {errorCode ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {errorCopy[errorCode] ?? "Sign-in could not be completed."}
            </p>
          ) : null}
          {inspection.ok ? (
            <form action={signInWithGoogle}>
              <Button type="submit" size="lg" className="h-10 w-full">
                Continue with Google
              </Button>
            </form>
          ) : (
            <div className="rounded-lg border bg-muted/60 px-3 py-3 text-sm">
              <p className="font-medium">Local setup is incomplete.</p>
              <p className="mt-1 text-muted-foreground">
                Copy <code className="font-mono text-xs">.env.example</code> to{" "}
                <code className="font-mono text-xs">.env.local</code> and set the variables below.
                No credentials are stored in the repository.
              </p>
              {inspection.missing.length > 0 ? (
                <p className="mt-3">
                  Missing:{" "}
                  <span className="font-mono text-xs">{inspection.missing.join(", ")}</span>
                </p>
              ) : null}
              {inspection.invalid.length > 0 ? (
                <p className="mt-2">
                  Invalid:{" "}
                  <span className="font-mono text-xs">{inspection.invalid.join(", ")}</span>
                </p>
              ) : null}
            </div>
          )}
        </CardContent>
        <CardFooter>
          <p className="text-xs text-muted-foreground">
            Google sign-in and Drive storage use separate OAuth clients. This screen only signs
            recruiters in.
          </p>
        </CardFooter>
      </Card>
    </main>
  );
}
