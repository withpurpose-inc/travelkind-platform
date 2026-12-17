// What a Volunteer's application forms do. The rules are core's: this says who
// asks and where they go next.
import "server-only";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { applyCopy } from "@/features/apply/copy";
import type { SendProblem } from "@/features/apply/problems";
import {
  FORM_CONTROL,
  SENT_BY,
  type SectionFormState,
  type SubmitState,
} from "@/features/forms/state";
import {
  applyAt,
  applyReviewAt,
  hostApplicationAt,
  publicPlacementAt,
  routes,
} from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { recordVersionOf, sectionAnswer, sectionSent } from "./section-submission";
import { getServices } from "./services";

const asVolunteer = (slug: string) => requireRole("volunteer", applyAt(slug));

// A form that names no version was shown of none that exists.
const shownBy = (id: string, form: FormData) => ({ id, recordVersion: recordVersionOf(form) ?? 0 });

// Past the explanation. However it went, the page shown afresh says where they
// stand: with a draft, or turned away.
export async function startDraft(slug: string): Promise<void> {
  const actor = await asVolunteer(slug);
  const result = await getServices().applications.apply.start(actor, slug);
  if (result.outcome === "denied") notFound();
  refresh();
}

export async function saveDraft(
  slug: string,
  id: string,
  form: FormData,
): Promise<SectionFormState> {
  const actor = await asVolunteer(slug);
  const sent = sectionSent(form);
  const question = textOf(form, FORM_CONTROL.asked) || undefined;
  const result = await getServices().applications.apply.save(actor, shownBy(id, form), {
    ...sent,
    question,
  });
  if (result.outcome === "none") notFound();
  if (result.outcome === "question_changed" || result.outcome === "unavailable") {
    // Shown afresh with the question now asked. One taken down is left as it is,
    // so that what was typed is not lost.
    if (result.outcome === "question_changed") refresh();
    const why = result.outcome === "unavailable" ? "unavailable" : "notSaved";
    return { refusal: applyCopy.editor[why], entries: sent.entries };
  }
  if (result.outcome === "saved" && textOf(form, FORM_CONTROL.next) === SENT_BY.onward) {
    redirect(applyReviewAt(slug));
  }
  return sectionAnswer(result, sent);
}

export async function sendApplication(
  slug: string,
  id: string,
  form: FormData,
): Promise<SubmitState<SendProblem>> {
  const actor = await asVolunteer(slug);
  // Where each message of it leads: the Volunteer and the Host to the
  // application, and Admin to their own area, which does not list them yet.
  const result = await getServices().applications.apply.submit(actor, shownBy(id, form), {
    volunteer: absoluteUrl(applyAt(slug)),
    host_member: absoluteUrl(hostApplicationAt(id)),
    admin: absoluteUrl(routes.admin),
  });
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  // Sent, now or before: the application's page says so.
  if (result.outcome === "submitted" || result.outcome === "locked") redirect(applyAt(slug));
  // One taken down has no page left to show: shown afresh, the reason would be lost.
  if (result.outcome !== "unavailable") refresh();
  return { problem: result.outcome };
}

export async function discardDraft(slug: string, id: string, form: FormData): Promise<void> {
  const actor = await asVolunteer(slug);
  const result = await getServices().applications.apply.discard(actor, shownBy(id, form));
  if (result.outcome === "denied") notFound();
  if (result.outcome === "discarded") redirect(publicPlacementAt(slug));
  // It changed, or was sent: the page shown afresh says which.
  redirect(applyAt(slug));
}
