// A published placement and the form that says what of it is public, read once
// for a request, however many parts of the page ask.
import "server-only";
import { cache } from "react";
import { getServices } from "./services";

export const readPublished = cache(async (slug: string) => {
  const { placements, wording } = getServices();
  const form = await wording.form("placement");
  const placement = await placements.published(slug, form);
  return placement && { form, placement };
});
