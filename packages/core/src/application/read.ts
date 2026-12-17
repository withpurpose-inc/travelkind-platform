// Reading applications, each as far as the person may (docs/04): a Volunteer
// their own, and Admin all that were sent. What a Host reads is in candidates.ts.
// Admin's notes come only here.
import type { Actor } from "../identity";
import type { TransactionContext } from "../ports";
import { readCandidates } from "./candidates";
import type { Application, SupportNote } from "./model";
import { reading, type Contact, type Which } from "./reading";
import { asAdmin, asVolunteer, type AdminWithin } from "./within";

type Dependencies = Parameters<typeof readCandidates>[0];

// A Volunteer's own application.
export type OwnApplication = Readonly<{ application: Application }>;

// What Admin reads: all of it, with the notes.
export type ReviewedApplication = Readonly<{
  application: Application;
  contact?: Contact;
  notes: ReadonlyArray<SupportNote>;
}>;

export function readApplications(dependencies: Dependencies) {
  const { applications } = dependencies;
  const { asking, find, list, count, contactOf } = reading(dependencies);
  const volunteer = (_: TransactionContext, actor: Actor) => asVolunteer(actor);
  const admin = (_: TransactionContext, actor: Actor) => asAdmin(actor);

  return {
    ...readCandidates(dependencies),

    own: (actor: Actor | undefined, id: string) =>
      asking<OwnApplication | undefined>(actor, volunteer, async (context, within) => {
        const application = await find(context, within, id);
        return application && { application };
      }),
    listOwn: (actor: Actor | undefined, page: number, which?: Which) =>
      list(actor, volunteer, page, which),
    countOwn: (actor: Actor | undefined) => count(actor, volunteer),

    forReview: (actor: Actor | undefined, id: string) =>
      asking<ReviewedApplication | undefined, AdminWithin>(
        actor,
        admin,
        async (context, within) => {
          const application = await find(context, within, id);
          if (!application) return undefined;
          return {
            application,
            contact: await contactOf(context, application),
            notes: await applications.notesOf(context, within.scope, application.id),
          };
        },
      ),
    overview: (actor: Actor | undefined, page: number, which?: Which) =>
      list(actor, admin, page, which),
    countOverview: (actor: Actor | undefined) => count(actor, admin),
  };
}
