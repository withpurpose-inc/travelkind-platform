// Which organisation each placement is of, by name, for Admin's pages.
import "server-only";
import type { Actor, Placement } from "@travelkind/core";
import { textOf } from "@/features/organisation/answer-text";
import { getServices } from "./services";

// Each organisation's name by its ID; one with no name yet is left out.
export async function hostNames(
  actor: Actor,
  placements: ReadonlyArray<Pick<Placement, "organisationId">>,
): Promise<ReadonlyMap<string, string>> {
  const found = await getServices().directory.organisations.named(
    actor,
    placements.map(({ organisationId }) => organisationId),
  );
  return new Map(
    (found ?? []).flatMap(({ id, details }) => {
      const name = textOf(details.organisation_name);
      return name ? [[id, name] as const] : [];
    }),
  );
}
