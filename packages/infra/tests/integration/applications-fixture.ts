// What the integration tests of applications share, over the services and people
// of the placement tests: a Volunteer, a live placement and what they answer.
import { currentForm, type Actor } from "@travelkind/core";
import { createDatabase, createUserRepository } from "@travelkind/db";
import { requiredAnswers } from "../../../../tools/required-answers";
import { SAID, admin, app, current, services, shown, submitted } from "./placements-fixture";

const form = currentForm("application");

// The required answers, with what a test gives besides.
export const applicationAnswers = (more: Readonly<Record<string, string>> = {}) => ({
  version: form.version,
  sections: form.sections.map(({ key }) => key),
  entries: { ...requiredAnswers(form, "application_submission"), ...more },
});

// Where the messages of a test lead.
export const APPLICATION_LINKS = {
  volunteer: "https://app.test/volunteer",
  host_member: "https://app.test/host",
  admin: "https://app.test/admin",
} as const;

export async function addVolunteer(email: string): Promise<Actor> {
  const database = createDatabase({ url: app.url, poolSize: 1 });
  try {
    return await database.transaction.run(async (context): Promise<Actor> => {
      const user = await createUserRepository().add(context, { email });
      return { userId: user!.id, roles: ["volunteer"], emailVerified: true };
    });
  } finally {
    await database.close();
  }
}

export const FEE = { amount: "100", currency: "GBP", days: "7", effectiveFrom: "" };

// Sets the fee asked from now, and gives the setting a page would then show.
export async function setFee() {
  await services.fees.set(admin, FEE);
  const current = await services.fees.current(admin);
  if (current.outcome !== "current") throw new Error(`no fee set: ${current.outcome}`);
  return current.setting.id;
}

// A published placement, and the address it is applied to by.
export async function publishedSlug() {
  const id = await submitted();
  await services.placements.review.approveAndPublish(admin, await shown(id), SAID);
  return (await current(id)).placement.slug!;
}
