import { redirect } from "next/navigation";
import { Suspense } from "react";
import { auth } from "@/lib/auth";
import { inspectEnv } from "@/lib/env";

export default function HomePage() {
  return (
    <Suspense>
      <HomeRedirect />
    </Suspense>
  );
}

async function HomeRedirect() {
  if (!inspectEnv().ok) {
    redirect("/login");
  }

  const session = await auth();
  redirect(session?.user?.id ? "/dashboard" : "/login");
  return null;
}
