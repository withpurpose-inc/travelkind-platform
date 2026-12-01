// What each sign-in form does when it is sent. The rules are core's: this reads
// the form, asks, keeps what comes back in cookies and says where to go next.
import "server-only";
import { ROLES } from "@travelkind/core";
import { redirect } from "next/navigation";
import type { FormState } from "@/features/account/form-state";
import { landingPath, returnPath } from "@/features/roles/landing";
import { routes } from "@/features/site/routes";
import { requestClient } from "./client-address";
import { forgetPending, keepPending, readPending } from "./pending-sign-in";
import { getServices } from "./services";
import { keepCookies, sentCookies } from "./session-cookies";

const account = () => getServices().account;

// A field as text. A form can also hold files or nothing at all, and an action
// can be called with something that is no form.
function textOf(form: FormData, name: string): string {
  const value = form instanceof FormData ? form.get(name) : null;
  return typeof value === "string" ? value : "";
}

export async function submitRegistration(form: FormData): Promise<FormState> {
  const email = textOf(form, "email");
  const role = textOf(form, "role");
  const result = await account().register({ email, role }, await requestClient());
  if (result.outcome === "invalid") return { error: result.field, email, role };
  if (result.outcome === "limited") return { error: "limited", email, role };
  await keepPending({ email: email.trim(), role });
  redirect(routes.enterCode);
}

export async function submitSignIn(form: FormData): Promise<FormState> {
  const email = textOf(form, "email");
  // Whose it is isn't known yet: any role's area will do until then.
  const next = returnPath(textOf(form, "next"), ROLES);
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
  await forgetPending();
  if (result.outcome === "second-step-needed") redirect(routes.secondStep);
  redirect(await arrival(pending.next));
}

// Where someone just signed in goes: asked with the cookies just set.
async function arrival(asked: string | undefined): Promise<string> {
  const visitor = await account().currentSession(await sentCookies());
  if (visitor.status === "second-step-setup") return routes.secondStep;
  if (visitor.status === "signed-out") return routes.signIn;
  return landingPath(visitor.actor.roles, asked);
}

export async function submitNewCode(): Promise<FormState> {
  const pending = await readPending();
  if (!pending) redirect(routes.signIn);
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
