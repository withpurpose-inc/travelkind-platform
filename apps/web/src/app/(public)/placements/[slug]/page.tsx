import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { siteCopy } from "@/features/site/copy";
import { PublicPlacementPage } from "@/features/placements/public-placement";
import { shareOf } from "@/features/placements/share";
import { readPublished } from "@/server/public-placement";
import { applyingFor } from "@/server/applying";
import { savingFor } from "@/server/saving";
import { getServices } from "@/server/services";

// Made whole for each request: a placement can be taken down at any time.
export const instant = false;

// The title and share preview come from public answers alone: a placement that
// is not published has none, and is told as no page.
export async function generateMetadata({
  params,
}: PageProps<"/placements/[slug]">): Promise<Metadata> {
  const found = await readPublished((await params).slug);
  // The proxy answers 404 for this (placement-gate.ts): this is for one taken
  // down since, whose page has already begun.
  if (!found) return { title: siteCopy.placeholders.notFound.title };
  const { title, description } = shareOf(found.placement.answers);
  return { title, description, openGraph: { title, description, type: "website" } };
}

export default async function PublicPlacement({ params }: PageProps<"/placements/[slug]">) {
  const found = await readPublished((await params).slug);
  if (!found) notFound();
  const feeNote = await getServices().placements.feeNote();
  const saving = await savingFor([found.placement.slug]);
  const applying = await applyingFor(found.placement.slug);
  return <PublicPlacementPage {...found} feeNote={feeNote} saving={saving} applying={applying} />;
}
