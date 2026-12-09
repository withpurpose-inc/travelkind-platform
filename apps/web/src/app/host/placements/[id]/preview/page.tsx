import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accountCopy } from "@/features/account/copy";
import { hostCopy } from "@/features/host/copy";
import { textOf } from "@/features/organisation/answer-text";
import { placementsCopy } from "@/features/placements/copy";
import { PlacementPreview } from "@/features/placements/placement-preview";
import { placementPreviewAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { sendPlacement } from "../../actions";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: placementsCopy.preview.eyebrow } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function PreviewPlacement({
  params,
}: PageProps<"/host/placements/[id]/preview">) {
  const { id } = await params;
  const actor = await requireRole("host_member", placementPreviewAt(id));
  const { placements, organisations, wording } = getServices();
  const record = await placements.own(actor, id);
  // Another organisation's placement is no page, as is an ID that names none.
  if (!record) notFound();
  const [form, feeNote, own] = await Promise.all([
    wording.form("placement"),
    placements.feeNote(),
    organisations.own(actor),
  ]);
  const name =
    own.outcome === "found" ? textOf(own.organisation.details.organisation_name) : undefined;
  return (
    <PlacementPreview
      form={form}
      record={record}
      host={name ?? hostCopy.unnamed}
      feeNote={feeNote}
      submit={sendPlacement.bind(null, id)}
      sendingLabel={accountCopy.sending}
    />
  );
}
