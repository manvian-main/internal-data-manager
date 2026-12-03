import Link from "next/link";
import { AppNav } from "@/components/layout/app-nav";
import { Button } from "@/components/ui/button";
import { signOutRecruiter } from "@/modules/auth/actions";
import type { UserRecord } from "@/modules/users/user.model";

export function AppHeader({ user }: { user: UserRecord }) {
  return (
    <header className="sticky top-0 z-30 border-b bg-card">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center gap-4 px-6">
        <Link href="/dashboard" className="shrink-0 text-sm font-semibold tracking-tight">
          Resume Repository
        </Link>
        <div className="h-4 w-px bg-border" aria-hidden />
        <AppNav isAdmin={user.role === "admin"} />
        <div className="ml-auto flex shrink-0 items-center gap-3">
          <div className="flex items-center gap-2 border-l pl-3">
            <span className="max-w-40 truncate text-sm font-medium">{user.name}</span>
            <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              {user.role}
            </span>
          </div>
          <form action={signOutRecruiter}>
            <Button type="submit" variant="outline" size="sm" className="h-8 px-3">
              Sign out
            </Button>
          </form>
        </div>
      </div>
    </header>
  );
}
