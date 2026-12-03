import { Suspense } from "react";
import { AppHeader } from "@/components/layout/app-header";
import { requireCurrentUser } from "@/modules/auth/current-user";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<AppShellFallback />}>
      <AuthenticatedApp>{children}</AuthenticatedApp>
    </Suspense>
  );
}

async function AuthenticatedApp({ children }: { children: React.ReactNode }) {
  const user = await requireCurrentUser();

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <AppHeader user={user} />
      <div className="flex flex-1 flex-col">{children}</div>
    </div>
  );
}

function AppShellFallback() {
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="sticky top-0 z-30 border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-6xl items-center px-6">
          <p className="text-sm font-semibold tracking-tight">Resume Repository</p>
        </div>
      </header>
      <p className="mx-auto w-full max-w-6xl px-6 py-8 text-sm text-muted-foreground">
        Checking your account…
      </p>
    </div>
  );
}
