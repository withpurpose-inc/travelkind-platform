// What a Host's decision form does when it is sent. The rules are core's: this
// reads the form, asks as the Host signed in, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { DECISION_CONTROL, type DecisionState } from "@/features/candidates/decision-state";
import {
  adminApplicationAt,
  hostApplicationAt,
  volunteerApplicationAt,
} from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { buttonSent } from "./button-submission";
import { textOf } from "./form-text";
import { getServices } from "./services";

const DECISIONS = { select: "select", notSelect: "notSelect" } as const;

export async function submitDecision(id: string, form: FormData): Promise<DecisionState> {
  const { actor, intent, shown } = await buttonSent({
    role: "host_member",
    back: hostApplicationAt(id),
    id,
    form,
    control: DECISION_CONTROL.intent,
    intents: DECISIONS,
  });
  const typed = textOf(form, "message");
  if (!intent) return { typed };
  // Where each message leads.
  const result = await getServices().applications.decide[intent](actor, shown, typed, {
    volunteer: absoluteUrl(volunteerApplicationAt(id)),
    admin: absoluteUrl(adminApplicationAt(id)),
  });
  if (result.outcome === "none" || result.outcome === "denied") notFound();
  if (result.outcome === "refused") return { problem: result.findings[0]?.problem, typed };
  // Not shown afresh: that would take away what was typed.
  if (result.outcome === "locked" || result.outcome === "unavailable") {
    return { stale: result.outcome, typed };
  }
  refresh();
  return result.outcome === "stale" ? { stale: "stale", typed } : {};
}
