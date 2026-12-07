// What the second step's forms do when they are sent. The rules are core's: this
// reads the form, asks, keeps what comes back in cookies and says where to go.
import "server-only";
import { SECOND_STEP_PROOF_KINDS, type SecondStepProof } from "@travelkind/core";
import { redirect } from "next/navigation";
import type { FormState } from "@/features/account/form-state";
import { isSetupShown, SETUP_INTENT, type SetupShown } from "@/features/account/second-step-setup";
import { routes } from "@/features/site/routes";
import { arrival } from "./arrival";
import { requestClient } from "./client-address";
import { textOf } from "./form-text";
import { forgetPending, readPending } from "./pending-sign-in";
import { qrPicture } from "./qr-picture";
import { getServices } from "./services";
import { keepCookies, sentCookies } from "./session-cookies";

const account = () => getServices().account;

// What to take the code as, when the form says: nothing for anything else.
const kindOf = (given: string) => SECOND_STEP_PROOF_KINDS.find((kind) => kind === given);

// Passing the step, to finish a sign-in that waits for it.
export async function submitSecondStep(form: FormData): Promise<FormState> {
  const pending = await readPending();
  if (!pending?.secondStep) redirect(routes.signIn);
  const kind = kindOf(textOf(form, "kind"));
  if (!kind) return { error: "secondStep" };
  const proof: SecondStepProof = { kind, code: textOf(form, "code") };
  const result = await account().passSecondStep(await sentCookies(), proof, await requestClient());
  if (result.outcome === "limited") return { error: "limited" };
  if (result.outcome === "refused") return { error: "secondStep" };
  await keepCookies(result.cookies);
  await forgetPending();
  redirect(await arrival(pending.next));
}

// What the setup form held when it was sent: what it showed before, if that is
// what it was.
const shownBefore = (before: FormState): SetupShown | undefined =>
  isSetupShown(before.setup) ? before.setup : undefined;

// What is shown of a setup. The code to scan is drawn afresh each time: what a
// form sends back is not shown as it came.
const showing = (setup: SetupShown) => ({ setup, qr: qrPicture(setup.uri) });

// Starting to set the step up, and then confirming it, by the one form.
export async function submitSecondStepSetup(before: FormState, form: FormData): Promise<FormState> {
  const client = await requestClient();
  const sent = await sentCookies();
  if (textOf(form, "intent") === SETUP_INTENT.start) {
    const result = await account().startSecondStep(sent, client);
    if (result.outcome === "denied") redirect(routes.secondStep);
    if (result.outcome === "limited") return { error: "limited" };
    if (result.outcome === "refused") return { error: "setup" };
    const { setupUri: uri, backupCodes } = result.setup;
    return showing({ uri, backupCodes });
  }
  const shown = shownBefore(before);
  if (!shown) return {};
  const name = textOf(form, "name");
  const result = await account().confirmSecondStep(sent, textOf(form, "code"), client, name);
  if (result.outcome === "denied") redirect(routes.secondStep);
  // What was typed of their name stays, whatever else was wrong.
  const again = { name, ...showing(shown) };
  if (result.outcome === "invalid-name") return { error: "name", ...again };
  if (result.outcome === "limited") return { error: "limited", ...again };
  if (result.outcome === "refused") return { error: "setupCode", ...again };
  await keepCookies(result.cookies);
  const pending = await readPending();
  await forgetPending();
  redirect(await arrival(pending?.next));
}
