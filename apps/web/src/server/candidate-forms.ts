// What a Host's decision form does when it is sent. The rules are core's: this
// reads the form, asks as the Host signed in, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { DECISION_CONTROL, type DecisionState } from "@/features/candidates/decision-state";
import { hostApplicationAt, routes } from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { intentOf, textOf } from "./form-text";
import { requireRole } from "./guard";
import { recordVersionOf } from "./section-submission";
import { getServices } from "./services";

const DECISIONS = { select: "select", notSelect: "notSelect" } as const;

export async function submitDecision(id: string, form: FormData): Promise<DecisionState> {
  const actor = await requireRole("host_member", hostApplicationAt(id));
  const typed = textOf(form, "message");
  const intent = intentOf(form, DECISION_CONTROL.intent, DECISIONS);
  // Sent by nothing that is a button of the form: nothing is decided.
  if (!intent) return { typed };
  // A form that names no version was shown of none that exists.
  const shown = { id, recordVersion: recordVersionOf(form) ?? 0 };
  // Where each message leads. A Volunteer's own page for an application, and
  // Admin's, are not built yet.
  const result = await getServices().applications.decide[intent](actor, shown, typed, {
    volunteer: absoluteUrl(routes.volunteer),
    admin: absoluteUrl(routes.admin),
  });
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  if (result.outcome === "refused") return { problem: result.findings[0]?.problem, typed };
  // Not shown afresh: that would take away what was typed.
  if (result.outcome === "locked") return { stale: "locked", typed };
  refresh();
  return result.outcome === "stale" ? { stale: "stale", typed } : {};
}
