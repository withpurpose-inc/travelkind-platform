// What the forms on a person's account page do when they are sent. The rules are
// core's: this reads the form, asks, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import { ADDRESS_INTENT, type AddressState, type NameState } from "@/features/account/form-state";
import { routes } from "@/features/site/routes";
import { requestClient } from "./client-address";
import { textOf } from "./form-text";
import { requireSignedIn } from "./guard";
import { getServices } from "./services";
import { keepCookies, sentCookies } from "./session-cookies";

export async function submitName(form: FormData): Promise<NameState> {
  // An action is an address anyone can call, so who sent it is asked again.
  const actor = await requireSignedIn(routes.account);
  const typed = textOf(form, "name");
  // No version at all reads as one that never was.
  const version = Number(textOf(form, "version"));
  const { outcome } = await getServices().account.saveName(actor, typed, version);
  if (outcome === "denied") notFound();
  if (outcome === "invalid") return { error: "name", typed };
  // The page is drawn again with what is saved now, and its version.
  refresh();
  return outcome === "stale" ? { error: "stale", typed } : { saved: true };
}

async function askForCode(typed: string): Promise<AddressState> {
  const { askForNewAddressCode } = getServices().account;
  const { outcome } = await askForNewAddressCode(await sentCookies(), typed, await requestClient());
  if (outcome === "denied") notFound();
  if (outcome === "sent") return { sentTo: typed.trim(), typed };
  if (outcome === "invalid") return { error: "email", typed };
  return { error: outcome === "sign-in-again" ? "signInAgain" : outcome, typed };
}

async function confirm(sentTo: string, code: string): Promise<AddressState> {
  const form = { email: sentTo, code };
  const { confirmNewAddress } = getServices().account;
  const result = await confirmNewAddress(await sentCookies(), form, await requestClient());
  if (result.outcome !== "changed") {
    if (result.outcome === "denied") notFound();
    const error = result.outcome === "sign-in-again" ? "signInAgain" : result.outcome;
    return { error: error === "refused" ? "code" : error, sentTo, typed: sentTo };
  }
  await keepCookies(result.cookies);
  refresh();
  return { changed: true };
}

export async function submitNewAddress(form: FormData): Promise<AddressState> {
  await requireSignedIn(routes.account);
  const email = textOf(form, "email");
  return textOf(form, "intent") === ADDRESS_INTENT.confirm
    ? confirm(email, textOf(form, "code"))
    : askForCode(email);
}
