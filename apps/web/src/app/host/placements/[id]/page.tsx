import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { placementsCopy } from "@/features/placements/copy";
import { revisePlacement } from "../actions";
import { PlacementProgress } from "@/features/placements/placement-progress";
import { placementAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";

// The title too is only for a Host: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("host_member")) ? { title: placementsCopy.progress.title } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function PlacementStatus({ params }: PageProps<"/host/placements/[id]">) {
  const { id } = await params;
  const actor = await requireRole("host_member", placementAt(id));
  const record = await getServices().placements.own(actor, id);
  // Another organisation's placement is no page, as is an ID that names none.
  if (!record) notFound();
  return <PlacementProgress record={record} revise={revisePlacement.bind(null, id)} />;
}
