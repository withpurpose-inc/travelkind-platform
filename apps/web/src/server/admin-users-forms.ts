// What the forms on the Admin users page do when they are sent. The rules are
// core's: this reads the form, asks, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import type { InviteState } from "@/features/invitations/form-state";
import { routes } from "@/features/site/routes";
import { absoluteUrl } from "./absolute-url";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

// Whoever sends these forms is asked again who they are: an action is an address
// anyone can call.
const actor = () => requireRole("admin", routes.adminUsers);

// The address in the email that opens the page for accepting.
const acceptLink = () => absoluteUrl(routes.acceptInvite);

export async function submitInvitation(form: FormData): Promise<InviteState> {
  const email = textOf(form, "email");
  const result = await getServices().invitations.invite(await actor(), email, acceptLink());
  // Someone who may not ask is sent away by requireRole before here.
  if (result.outcome === "denied") notFound();
  if (result.outcome === "invalid") return { error: "email", email };
  if (result.outcome === "already-admin") return { error: "admin", email };
  if (result.outcome === "already-invited") return { error: "invited", email };
  refresh();
  return { invited: result.invitation.email };
}

export async function submitWithdrawal(form: FormData): Promise<void> {
  await getServices().invitations.withdraw(await actor(), textOf(form, "id"));
  refresh();
}
