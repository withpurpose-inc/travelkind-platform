// What the security forms on a person's account page do when they are sent. The
// rules are core's: this reads the form, asks, and says what came of it.
import "server-only";
import { notFound, redirect } from "next/navigation";
import { SECURITY_INTENT, type SecurityState } from "@/features/account/form-state";
import { routes } from "@/features/site/routes";
import { requestClient } from "./client-address";
import { textOf } from "./form-text";
import { requireSignedIn } from "./guard";
import { getServices } from "./services";
import { sentCookies } from "./session-cookies";

const account = () => getServices().account;

// Why a change that asks for the second step was not made.
function refusal(outcome: "refused" | "limited" | "denied"): SecurityState {
  if (outcome === "denied") notFound();
  return { error: outcome === "refused" ? "code" : "limited" };
}

async function signOutOthers(): Promise<SecurityState> {
  const { outcome } = await account().signOutElsewhere(await sentCookies());
  if (outcome === "denied") notFound();
  return { othersSignedOut: true };
}

async function makeBackupCodes(code: string): Promise<SecurityState> {
  const result = await account().newBackupCodes(await sentCookies(), code, await requestClient());
  return result.outcome === "done" ? { backupCodes: result.done } : refusal(result.outcome);
}

async function replaceAuthenticator(code: string): Promise<SecurityState> {
  const sent = await sentCookies();
  const result = await account().replaceSecondStep(sent, code, await requestClient());
  if (result.outcome !== "done") return refusal(result.outcome);
  // Where the new one is set up, which nothing else is open to them until.
  redirect(routes.secondStep);
}

export async function submitSecurity(form: FormData): Promise<SecurityState> {
  await requireSignedIn(routes.account);
  const intent = textOf(form, "intent");
  if (intent === SECURITY_INTENT.others) return signOutOthers();
  if (intent === SECURITY_INTENT.backupCodes) return makeBackupCodes(textOf(form, "code"));
  if (intent === SECURITY_INTENT.authenticator) return replaceAuthenticator(textOf(form, "code"));
  return {};
}
