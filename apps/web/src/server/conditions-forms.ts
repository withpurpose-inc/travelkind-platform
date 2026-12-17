// What the Host conditions' forms do when they are sent. The rules are core's:
// this reads the form, asks, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound, redirect } from "next/navigation";
import type { ConditionsState, SigningState } from "@/features/conditions/states";
import { routes } from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

const asAdmin = () => requireRole("admin", routes.adminConditions);

export async function submitVersion(form: FormData): Promise<ConditionsState> {
  const label = textOf(form, "label");
  const body = textOf(form, "body");
  const isCurrent = textOf(form, "current") !== "";
  const result = await getServices().organisations.conditions.make(await asAdmin(), {
    label,
    body,
    isCurrent,
  });
  // Someone who may not is sent away by requireRole before here.
  if (result.outcome === "denied") notFound();
  if (result.outcome === "invalid") return { error: "invalid", label, body };
  refresh();
  return { made: result.version.label };
}

export async function submitChoice(form: FormData): Promise<void> {
  await getServices().organisations.conditions.choose(await asAdmin(), textOf(form, "id"));
  refresh();
}

export async function submitSigning(form: FormData): Promise<SigningState> {
  const actor = await requireRole("host_member", routes.hostSign);
  const signatoryName = textOf(form, "signatory");
  const link = absoluteUrl(routes.host);
  const result = await getServices().organisations.sign(
    actor,
    {
      conditionsVersionId: textOf(form, "version"),
      signatoryName,
      acknowledged: textOf(form, "acknowledged") !== "",
    },
    link,
  );
  if (result.outcome === "denied") notFound();
  if (result.outcome === "invalid") return { error: result.field, signatoryName };
  if (result.outcome === "not_current" || result.outcome === "stale") {
    // Shown afresh: the version, or the organisation, is not what it was.
    refresh();
    return { error: "not_current", signatoryName };
  }
  if (result.outcome === "incomplete" || result.outcome === "no_conditions") {
    return { error: result.outcome, signatoryName };
  }
  redirect(routes.host);
}
