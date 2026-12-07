// What the forms on a person's account page do when they are sent. The rules are
// core's: this reads the form, asks, and says what came of it.
import "server-only";
import { refresh } from "next/cache";
import { notFound } from "next/navigation";
import type { NameState } from "@/features/account/form-state";
import { routes } from "@/features/site/routes";
import { textOf } from "./form-text";
import { requireSignedIn } from "./guard";
import { getServices } from "./services";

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
