// What a Host's placement forms do. The rules are core's: this says who asks and
// where they go next.
import "server-only";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { SectionFormState } from "@/features/forms/state";
import type { SubmitState } from "@/features/placements/submit-state";
import {
  placementAt,
  placementEditAt,
  placementPreviewAt,
  reviewAt,
  routes,
} from "@/features/site/routes";
import { requireRole } from "./guard";
import { recordVersionOf, sectionAnswer, sectionSent } from "./section-submission";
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

// Takes a published placement up again, to change it: the published one stays up
// until what is changed is approved. Whatever comes of it, the Host is sent to
// where the placement now is.
export async function startRevision(id: string, form: FormData): Promise<void> {
  const actor = await requireRole("host_member", placementAt(id));
  // A form that names no version was shown of none that exists.
  const shown = { id, recordVersion: recordVersionOf(form) ?? 0 };
  const result = await getServices().placements.startRevision(actor, shown);
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  redirect(result.outcome === "saved" ? placementEditAt(id) : placementAt(id));
}

// Sends a placement to TravelKind. The messages that tell of it carry the
// Host's status page and the Admin's area.
export async function submitPlacement(id: string, form: FormData): Promise<SubmitState> {
  const actor = await requireRole("host_member", placementPreviewAt(id));
  const { app, placements } = getServices();
  const at = (route: string) => new URL(route, app.url).toString();
  // A form that names no version was shown of none that exists.
  const shown = { id, recordVersion: recordVersionOf(form) ?? 0 };
  const result = await placements.submit(actor, shown, {
    host_member: at(placementAt(id)),
    admin: at(reviewAt(id)),
  });
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  // Sent already, or no longer ready to be: the status page says where it is.
  if (result.outcome === "submitted" || result.outcome === "locked") redirect(placementAt(id));
  // Shown afresh: what is missing, or what changed, is not what it was.
  refresh();
  return { problem: result.outcome === "incomplete" ? "incomplete" : "stale" };
}
