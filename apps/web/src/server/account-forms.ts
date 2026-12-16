// What each sign-in form does when it is sent. The rules are core's: this reads
// the form, asks, keeps what comes back in cookies and says where to go next.
import "server-only";
import { ROLES } from "@travelkind/core";
import { redirect } from "next/navigation";
import type { FormState } from "@/features/account/form-state";
import { returnPath } from "@/features/roles/landing";
import { routes } from "@/features/site/routes";
import { arrival } from "./arrival";
import { requestClient } from "./client-address";
import { textOf } from "./form-text";
import { forgetPending, keepPending, readPending } from "./pending-sign-in";
import { getServices } from "./services";
import { keepCookies, sentCookies } from "./session-cookies";

const account = () => getServices().account;

// The page to come back to. Whose it is isn't known yet: any role's area will do
// until then.
const askedFor = (form: FormData) => returnPath(textOf(form, "next"), ROLES);

export async function submitRegistration(form: FormData): Promise<FormState> {
  const email = textOf(form, "email");
  const role = textOf(form, "role");
  const next = askedFor(form);
  const result = await account().register({ email, role }, await requestClient());
  if (result.outcome === "invalid") return { error: result.field, email, role };
  if (result.outcome === "limited") return { error: "limited", email, role };
  await keepPending({ email: email.trim(), role, next });
  redirect(routes.enterCode);
}

export async function submitSignIn(form: FormData): Promise<FormState> {
  const email = textOf(form, "email");
  const next = askedFor(form);
  const result = await account().askForCode(email, await requestClient());
  if (result.outcome === "invalid") return { error: result.field, email };
  if (result.outcome === "limited") return { error: "limited", email };
  await keepPending({ email: email.trim(), next });
  redirect(routes.enterCode);
}

export async function submitCode(form: FormData): Promise<FormState> {
  const pending = await readPending();
  if (!pending) redirect(routes.signIn);
  const filled = { ...pending, code: textOf(form, "code") };
  const result = await account().confirmCode(filled, await sentCookies(), await requestClient());
  if (result.outcome === "refused") return { error: "code" };
  if (result.outcome === "limited") return { error: "limited" };
  await keepCookies(result.cookies);
  const waiting = result.outcome === "second-step-needed";
  const to = waiting ? routes.secondStep : await arrival(pending.next);
  // The second step's page needs the page to come back to.
  if (to === routes.secondStep) await keepPending({ ...pending, secondStep: true });
  else await forgetPending();
  redirect(to);
}

export async function submitNewCode(): Promise<FormState> {
  const pending = await readPending();
  // Not once the code was entered: the sign-in is begun again.
  if (!pending || pending.secondStep) redirect(routes.signIn);
  const { email, role } = pending;
  const client = await requestClient();
  const result =
    role === undefined
      ? await account().askForCode(email, client)
      : await account().register({ email, role }, client);
  if (result.outcome === "invalid") return { error: result.field };
  if (result.outcome === "limited") return { error: "limited" };
  await keepPending(pending);
  return { sent: true };
}

export async function submitSignOut(): Promise<never> {
  await keepCookies(await account().signOut(await sentCookies()));
  await forgetPending();
  redirect(routes.signIn);
}
