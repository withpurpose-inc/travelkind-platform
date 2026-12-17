import { applicationFormFor } from "@travelkind/core";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ApplicationDetail } from "@/features/my-applications/application-detail";
import { myApplicationsCopy } from "@/features/my-applications/copy";
import { applyAt, volunteerApplicationAt } from "@/features/site/routes";
import { hasRole, requireRole } from "@/server/guard";
import { getServices } from "@/server/services";
import { answerApplication } from "../actions";

// The title too is only for a Volunteer: a refused visitor is otherwise sent it.
export async function generateMetadata(): Promise<Metadata> {
  return (await hasRole("volunteer")) ? { title: myApplicationsCopy.eyebrow } : {};
}
// Made whole for each request: it depends on who asks (docs/02, ADR-01).
export const instant = false;

export default async function MyApplication({ params }: PageProps<"/volunteer/applications/[id]">) {
  const { id } = await params;
  const actor = await requireRole("volunteer", volunteerApplicationAt(id));
  const { applications, forms } = getServices();
  const read = await applications.read.mine(actor, id);
  // Another's, or an ID that names none.
  if (!read) notFound();
  const { slug } = read.placement;
  // A draft is written where it is applied from, while that page is there.
  if (read.application.status === "draft" && slug !== undefined) redirect(applyAt(slug));
  const form = applicationFormFor(await forms.form("application"), read.question);
  return <ApplicationDetail form={form} read={read} action={answerApplication.bind(null, id)} />;
}
