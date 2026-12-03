"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";

export function AppNav({ isAdmin }: { isAdmin: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="flex items-center gap-1">
      <NavItem href="/resumes/new" active={pathname.startsWith("/resumes")}>
        Add resume
      </NavItem>
      {isAdmin ? (
        <NavItem href="/settings/storage" active={pathname.startsWith("/settings")}>
          Storage
        </NavItem>
      ) : null}
    </nav>
  );
}

function NavItem({ href, active, children }: { href: string; active: boolean; children: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-8 items-center rounded-md px-2.5 text-sm",
        active ? "bg-accent font-medium text-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      {children}
    </Link>
  );
}
