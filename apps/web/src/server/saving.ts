// How the one asking stands to these placements, for the pages anyone reads.
import "server-only";
import type { Saving } from "@/features/saved/saving";
import { actorWith } from "./guard";
import { getServices } from "./services";
import { currentVisitor } from "./visitor";

// Nothing for someone signed in who is no Volunteer: there is nothing they can do.
export async function savingFor(slugs: ReadonlyArray<string>): Promise<Saving | undefined> {
  if ((await currentVisitor()).status === "signed-out") return { as: "visitor" };
  const actor = await actorWith("volunteer");
  if (!actor) return undefined;
  const saved = await getServices().placements.bookmarks.savedAmong(actor, slugs);
  return { as: "volunteer", saved: new Set(saved) };
}
