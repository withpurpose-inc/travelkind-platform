// What a Volunteer's answer does when it is sent. The rules are core's: this reads
// the form, asks as the Volunteer signed in, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { ANSWER_CONTROL, type AnswerState } from "@/features/my-applications/answer-state";
import { hostApplicationAt, routes, volunteerApplicationAt } from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { buttonSent } from "./button-submission";
import { textOf } from "./form-text";
import { getServices } from "./services";

const ANSWERS = { commit: true, decline: true, withdraw: true, discard: true } as const;

export async function submitAnswer(id: string, form: FormData): Promise<AnswerState> {
  const { actor, intent, shown } = await buttonSent({
    role: "volunteer",
    back: volunteerApplicationAt(id),
    id,
    form,
    control: ANSWER_CONTROL.intent,
    intents: ANSWERS,
  });
  if (!intent) return {};
  const { applications } = getServices();
  // Where each message leads. Admin's page for an application is not built yet.
  const others = {
    host_member: absoluteUrl(hostApplicationAt(id)),
    admin: absoluteUrl(routes.admin),
  };
  const send = {
    commit: () =>
      applications.commit(actor, shown, textOf(form, ANSWER_CONTROL.feeSetting), {
        ...others,
        volunteer: absoluteUrl(volunteerApplicationAt(id)),
      }),
    decline: () => applications.respond.decline(actor, shown, others),
    withdraw: () => applications.respond.withdraw(actor, shown, others),
    discard: () => applications.apply.discard(actor, shown),
  };
  const { outcome } = await send[intent]();
  if (outcome === "none" || outcome === "denied") notFound();
  // The draft's page is gone with it.
  if (outcome === "discarded") redirect(routes.volunteerApplications);
  // Nothing was typed, so the page is always shown afresh, as it now stands.
  refresh();
  if (outcome === "committed" || outcome === "responded") return {};
  return { problem: outcome };
}
