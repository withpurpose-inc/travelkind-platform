import { applicationFormFor } from "@travelkind/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accountCopy } from "@/features/account/copy";
import { CandidateDetail } from "@/features/candidates/candidate-detail";
import { candidatesCopy } from "@/features/candidates/copy";
import { hostApplicationAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { decideOnCandidate } from "../actions";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: candidatesCopy.eyebrow } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Candidate({ params }: PageProps<"/host/applications/[id]">) {
  const { id } = await params;
  const actor = await requireRole("host_member", hostApplicationAt(id));
  const { applications, forms } = getServices();
  const candidate = await applications.read.candidate(actor, id);
  // A draft, another organisation's, or an ID that names none.
  if (!candidate) notFound();
  const form = applicationFormFor(await forms.form("application"), candidate.question);
  return (
    <CandidateDetail
      form={form}
      candidate={candidate}
      action={decideOnCandidate.bind(null, id)}
      sendingLabel={accountCopy.sending}
    />
  );
}
