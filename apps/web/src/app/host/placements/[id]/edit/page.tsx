import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { accountCopy } from "@/features/account/copy";
import { placementsCopy } from "@/features/placements/copy";
import { PlacementEditor } from "@/features/placements/editor";
import { placementEditAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { ImageSection } from "@/features/placements/images/image-section";
import {
  describePlacementImage,
  finishPlacementImage,
  removePlacementImage,
  savePlacementSection,
  startPlacementImage,
  uploadPlacementImage,
} from "../../actions";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: placementsCopy.editor.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function EditPlacement({ params }: PageProps<"/host/placements/[id]/edit">) {
  const { id } = await params;
  const actor = await requireRole("host_member", placementEditAt(id));
  const record = await getServices().placements.own(actor, id);
  // Another organisation's placement is no page, as is an ID that names none.
  if (!record) notFound();
  const form = await getServices().wording.form("placement");
  const listed = await getServices().placements.images.list(actor, id);
  // Told of already: the placement was found just now, and a Host may.
  if (listed.outcome !== "listed") notFound();
  return (
    <PlacementEditor
      form={form}
      record={record}
      action={savePlacementSection.bind(null, id)}
      sendingLabel={accountCopy.sending}
      images={
        <ImageSection
          placementId={id}
          listed={listed}
          actions={{
            upload: uploadPlacementImage,
            describe: describePlacementImage,
            remove: removePlacementImage,
            start: startPlacementImage,
            finish: finishPlacementImage,
          }}
        />
      }
    />
  );
}
