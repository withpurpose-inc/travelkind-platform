// What the saved placements forms do. The rules are core's: this says who asks.
import "server-only";
import { refresh } from "next/cache";
import { publicPlacementAt } from "@/features/site/routes";
import { textOf } from "./form-text";
import { requireRole } from "./guard";
import { getServices } from "./services";

// Who asks and about which placement. One whose session ended is sent to sign in
// and back to the placement.
async function asked(form: FormData) {
  const slug = textOf(form, "slug");
  const actor = await requireRole("volunteer", publicPlacementAt(slug));
  return { actor, slug };
}

export async function submitSave(form: FormData): Promise<void> {
  const { actor, slug } = await asked(form);
  // One taken down meanwhile is not saved: the page shown afresh says so.
  await getServices().placements.bookmarks.save(actor, slug);
  refresh();
}

export async function submitRemoveSaved(form: FormData): Promise<void> {
  const { actor, slug } = await asked(form);
  await getServices().placements.bookmarks.remove(actor, slug);
  refresh();
}
