import { isLive } from "@travelkind/core";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accountCopy } from "@/features/account/copy";
import { reviewCopy } from "@/features/placement-review/copy";
import { PlacementReview } from "@/features/placement-review/placement-review";
import { directoryCopy } from "@/features/directory/copy";
import { reviewAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { hostNames } from "@/server/placement-hosts";
import { getServices } from "@/server/services";
import { reviewPlacement, takeDownPlacement } from "../actions";

// The title too is only for an Admin: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("admin")) ? { title: reviewCopy.review.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function ReviewPlacement({ params }: PageProps<"/admin/placements/[id]">) {
  const { id } = await params;
  const actor = await requireRole("admin", reviewAt(id));
  const { placements, forms } = getServices();
  const record = await placements.forReview(actor, id);
  // A draft is not the queue's to hold, unless it is a change to one that is live:
  // that is Admin's to take down. Nor is an ID that names none.
  if (!record || (record.placement.status === "draft" && !isLive(record.placement))) notFound();
  const [form, hosts] = await Promise.all([
    forms.form("placement"),
    hostNames(actor, [record.placement]),
  ]);
  return (
    <PlacementReview
      form={form}
      record={record}
      host={hosts.get(record.placement.organisationId) ?? directoryCopy.organisations.unnamed}
      action={reviewPlacement.bind(null, id)}
      sendingLabel={accountCopy.sending}
      takeDown={takeDownPlacement.bind(null, id)}
    />
  );
}
