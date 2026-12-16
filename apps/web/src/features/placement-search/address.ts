// The address of the search for what was asked, which is how what was asked is
// kept: in the address, so that it can be shared, and back and forward work.
import type { PlacementCriteria } from "@travelkind/core";
import { routes } from "@/features/site/routes";

// A query value that is the default is left out, so that the plain search is the
// plain address.
export function searchAddress({ q, mode, location, expertise, page }: PlacementCriteria): string {
  const query = new URLSearchParams();
  for (const [name, value] of Object.entries({ q, mode, location, expertise })) {
    if (value) query.set(name, value);
  }
  if (page > 1) query.set("page", String(page));
  const text = query.toString();
  return text ? `${routes.placements}?${text}` : routes.placements;
}
