// What a Host's workspace pages share: the organisation, and its placements once
// it can have any.
import "server-only";
import { mayDevelopPlacements, type Actor } from "@travelkind/core";
import { notFound } from "next/navigation";
import { getServices } from "./services";

export async function hostWorkspace(actor: Actor) {
  const { organisations, placements } = getServices();
  const own = await organisations.own(actor);
  if (own.outcome === "denied") notFound();
  const organisation = own.outcome === "found" ? own.organisation : undefined;
  const mayCreate = organisation !== undefined && mayDevelopPlacements(actor, organisation);
  const counts = mayCreate ? await placements.countOwn(actor) : undefined;
  return { organisation, mayCreate, counts };
}
