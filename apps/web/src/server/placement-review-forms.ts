// What Admin's decision form does when it is sent. The rules are core's: this
// reads the form, asks as the Admin signed in, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import type { LinkTo } from "@travelkind/core";
import { notFound, redirect } from "next/navigation";
import type { ReviewIntent, ReviewState } from "@/features/placement-review/decision-state";
import { REVIEW_CONTROL } from "@/features/placement-review/decision-state";
import { placementAt, publicPlacementAt, reviewAt } from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { recordVersionOf } from "./section-submission";
import { getServices } from "./services";

const WAYS = {
  note: "saveNote",
  changes: "requestChanges",
  approve: "approveAndPublish",
} as const satisfies Record<ReviewIntent, string>;

const intentOf = (form: FormData) => {
  const asked = textOf(form, REVIEW_CONTROL.intent);
  return (Object.keys(WAYS) as ReviewIntent[]).find((intent) => intent === asked);
};

export async function submitReview(id: string, form: FormData): Promise<ReviewState> {
  const actor = await requireRole("admin", reviewAt(id));
  const typed = { message: textOf(form, "message"), note: textOf(form, "note") };
  const intent = intentOf(form);
  // Sent by nothing that is a button of the form: nothing is decided.
  if (!intent) return { typed };
  const { placements } = getServices();
  // A form that names no version was shown of none that exists.
  const shown = { id, recordVersion: recordVersionOf(form) ?? 0 };
  // Where the Host is told to look: the public page of what was published, and
  // else the status page, where TravelKind's message is read.
  const linkTo: LinkTo = ({ slug }) =>
    absoluteUrl(intent === "approve" && slug ? publicPlacementAt(slug) : placementAt(id));
  const result = await placements.review[WAYS[intent]](actor, shown, typed, linkTo);
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  if (result.outcome === "refused") {
    const problems = Object.fromEntries(result.findings.map(({ key, problem }) => [key, problem]));
    return { problems, typed };
  }
  // Not shown afresh: that would take away what was typed.
  if (result.outcome === "locked") return { stale: "locked", typed };
  if (result.outcome === "images_missing") return { unpublished: "images_missing", typed };
  refresh();
  if (result.outcome === "stale") return { stale: "stale", typed };
  return { saved: intent === "note" };
}

// Takes a live placement down. Whatever comes of it, the page shows where it is.
export async function archivePlacement(id: string, form: FormData): Promise<void> {
  const actor = await requireRole("admin", reviewAt(id));
  // A form that names no version was shown of none that exists.
  const shown = { id, recordVersion: recordVersionOf(form) ?? 0 };
  const result = await getServices().placements.review.archive(actor, shown);
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  redirect(reviewAt(id));
}
