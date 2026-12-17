// How the one asking stands to applying, for the page anyone reads.
import "server-only";
import type { Applying } from "@/features/apply/applying";
import { actorWith } from "./guard";
import { getServices } from "./services";
import { currentVisitor } from "./visitor";

// Nothing where there is nothing they can do: someone signed in who is no
// Volunteer, or a placement of their own organisation.
export async function applyingFor(slug: string): Promise<Applying | undefined> {
  if ((await currentVisitor()).status === "signed-out") return { as: "visitor" };
  const actor = await actorWith("volunteer");
  if (!actor) return undefined;
  const standing = await getServices().applications.standing(actor, slug);
  if (standing.outcome !== "open") return undefined;
  return { as: "volunteer", status: standing.application?.status };
}
