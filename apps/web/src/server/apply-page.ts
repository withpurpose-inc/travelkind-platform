// What the pages of applying are drawn from.
import "server-only";
import { applicationFormFor } from "@travelkind/core";
import { notFound, redirect } from "next/navigation";
import { withNext } from "@/features/roles/landing";
import { routes } from "@/features/site/routes";
import { requireRole } from "./guard";
import { readPublished } from "./public-placement";
import { getServices } from "./services";
import { currentVisitor } from "./visitor";

// Someone signed out is sent to sign up, not to sign in: most who apply are new.
export async function applyPage(slug: string, path: string) {
  if ((await currentVisitor()).status === "signed-out") redirect(withNext(routes.signUp, path));
  const actor = await requireRole("volunteer", path);
  const found = await readPublished(slug);
  if (!found) notFound();
  const { applications, forms } = getServices();
  const standing = await applications.standing(actor, slug);
  if (standing.outcome === "denied" || standing.outcome === "unavailable") notFound();
  // Of a placement of their own organisation there is nothing to fill in.
  const question = standing.outcome === "open" ? standing.question : undefined;
  const form = applicationFormFor(await forms.form("application"), question);
  return { placement: found.placement, placementForm: found.form, standing, form };
}
