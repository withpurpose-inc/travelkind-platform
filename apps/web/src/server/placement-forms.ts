// What a Host's placement forms do. The rules are core's: this says who asks and
// where they go next.
import "server-only";
import { notFound, redirect } from "next/navigation";
import type { SectionFormState } from "@/features/forms/state";
import { placementEditAt, routes } from "@/features/site/routes";
import { requireRole } from "./guard";
import { sectionAnswer, sectionSent } from "./section-submission";
import { getServices } from "./services";

export async function startPlacement(): Promise<void> {
  const actor = await requireRole("host_member", routes.hostPlacements);
  const result = await getServices().placements.create(actor);
  if (result.outcome === "denied") notFound();
  redirect(placementEditAt(result.placement.id));
}

export async function submitPlacementSection(
  id: string,
  form: FormData,
): Promise<SectionFormState> {
  const actor = await requireRole("host_member", placementEditAt(id));
  const sent = sectionSent(form);
  // A form that names no version was shown of none that exists.
  const shown = { id, recordVersion: sent.recordVersion ?? 0 };
  const result = await getServices().placements.save(actor, shown, sent);
  if (result.outcome === "none") notFound();
  return sectionAnswer(result, sent);
}
