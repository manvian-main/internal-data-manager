import { Suspense } from "react";
import { redirect } from "next/navigation";
import { candidateListHref, parseCandidateListQuery } from "@/modules/candidates/candidate-query";

export default function CandidatesPage({ searchParams }: PageProps<"/candidates">) {
  return (
    <Suspense>
      <CandidatesRedirect searchParams={searchParams} />
    </Suspense>
  );
}

async function CandidatesRedirect({ searchParams }: { searchParams: PageProps<"/candidates">["searchParams"] }) {
  const params = await searchParams;
  redirect(candidateListHref(parseCandidateListQuery(params)));
  return null;
}
