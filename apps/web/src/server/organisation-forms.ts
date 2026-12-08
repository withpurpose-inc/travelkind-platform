// What the organisation form does when a section is sent. The rules are core's:
// this says whose record the section is saved to.
import "server-only";
import type { SectionFormState } from "@/features/forms/state";
import { routes } from "@/features/site/routes";
import { requireRole } from "./guard";
import { sectionAnswer, sectionSent } from "./section-submission";
import { getServices } from "./services";

export async function submitSection(form: FormData): Promise<SectionFormState> {
  const actor = await requireRole("host_member", routes.hostOrganisation);
  const sent = sectionSent(form);
  const link = new URL(routes.hostReview, getServices().app.url).toString();
  return sectionAnswer(await getServices().organisations.save(actor, sent, link), sent);
}
