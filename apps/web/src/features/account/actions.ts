// Signing out, offered wherever someone is signed in. Keep its name: a form
// already open names the action it sends to (docs/02, ADR-09).
"use server";

import { submitSignOut } from "@/server/account-forms";

export async function leave(): Promise<void> {
  await submitSignOut();
}
