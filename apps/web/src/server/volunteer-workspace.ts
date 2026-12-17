// What a Volunteer's workspace pages share: how many placements they have saved,
// and their applications by status.
import "server-only";
import type { Actor } from "@travelkind/core";
import { notFound } from "next/navigation";
import { getServices } from "./services";

export async function volunteerWorkspace(actor: Actor) {
  const { placements, applications } = getServices();
  const [saved, counts] = await Promise.all([
    placements.bookmarks.count(actor),
    applications.read.countMine(actor),
  ]);
  if (saved === undefined || !counts) notFound();
  return { saved, counts };
}
