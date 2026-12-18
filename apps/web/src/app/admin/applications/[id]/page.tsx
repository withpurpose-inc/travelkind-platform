import { applicationFormFor } from "@travelkind/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accountCopy } from "@/features/account/copy";
import { adminApplicationsCopy } from "@/features/admin-applications/copy";
import { AdminApplication } from "@/features/admin-applications/detail";
import { adminApplicationAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostNames } from "@/server/placement-hosts";
import { getServices } from "@/server/services";
import { addSupportNote } from "../actions";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: adminApplicationsCopy.eyebrow } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function Application({ params }: PageProps<"/admin/applications/[id]">) {
  const { id } = await params;
  const actor = await requireRole("admin", adminApplicationAt(id));
  const { applications, forms } = getServices();
  const reviewed = await applications.read.forReview(actor, id);
  // A draft, or an ID that names none.
  if (!reviewed) notFound();
  const hosts = await hostNames(actor, [reviewed.placement]);
  const form = applicationFormFor(await forms.form("application"), reviewed.question);
  return (
    <AdminApplication
      form={form}
      reviewed={reviewed}
      host={hosts.get(reviewed.placement.organisationId)}
      action={addSupportNote.bind(null, id)}
      sendingLabel={accountCopy.sending}
    />
  );
}
