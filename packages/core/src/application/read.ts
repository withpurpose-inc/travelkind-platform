// Reading applications, each as far as the person may (docs/04). A Host reads
// what the Volunteer wrote from the moment it was sent, and the Volunteer's
// contact details only once they are selected. Admin's notes come only here.
import type { Actor, UserRepository } from "../identity";
import {
  isRecordId,
  pageQuery,
  readWithin,
  toPage,
  type Page,
  type Transaction,
  type TransactionContext,
} from "../ports";
import type { Application, SupportNote } from "./model";
import { mayReadCandidates } from "./policy";
import type { ApplicationCounts, ApplicationRepository } from "./repository";
import { CONTACT_SHARED_STATUSES, type ApplicationStatus } from "./state";
import { asAdmin, asHost, asVolunteer, type Organisations, type Within } from "./within";

type Dependencies = Readonly<{
  transaction: Transaction;
  applications: ApplicationRepository;
  organisations: Organisations;
  users: Pick<UserRepository, "find">;
}>;

// How to reach the Volunteer.
export type Contact = Readonly<{ email: string }>;

// A Volunteer's own application.
export type OwnApplication = Readonly<{ application: Application }>;

// What a Host reads: the contact is there only from selection.
export type Candidate = Readonly<{ application: Application; contact?: Contact }>;

// What Admin reads: all of it, with the notes.
export type ReviewedApplication = Readonly<{
  application: Application;
  contact?: Contact;
  notes: ReadonlyArray<SupportNote>;
}>;

export type Which = Readonly<{ statuses?: ReadonlyArray<ApplicationStatus>; placementId?: string }>;

type Role = "volunteer" | "host" | "admin";

export function readApplications({
  transaction,
  applications,
  organisations,
  users,
}: Dependencies) {
  const asking = <Result>(
    actor: Actor | undefined,
    role: Role,
    work: (context: TransactionContext, within: Within) => Promise<Result>,
  ): Promise<Result | undefined> =>
    readWithin(
      transaction,
      actor,
      (context, who) =>
        role === "volunteer"
          ? asVolunteer(who)
          : role === "admin"
            ? asAdmin(who)
            : asHost(organisations, context, who, mayReadCandidates),
      work,
    );

  const contactOf = async (context: TransactionContext, { volunteerId }: Application) => {
    const user = await users.find(context, volunteerId);
    return user && { email: user.email };
  };

  const find = (context: TransactionContext, { scope }: Within, id: string) =>
    isRecordId(id) ? applications.find(context, scope, id) : Promise.resolve(undefined);

  const list = (actor: Actor | undefined, role: Role, page: number, which: Which = {}) =>
    asking<Page<Application>>(actor, role, async (context, { scope }) => {
      const rows = await applications.list(context, scope, { ...which, ...pageQuery(page) });
      return toPage(rows, page);
    });

  const count = (actor: Actor | undefined, role: Role) =>
    asking<ApplicationCounts>(actor, role, (context, { scope }) =>
      applications.countByStatus(context, scope),
    );

  return {
    own: (actor: Actor | undefined, id: string) =>
      asking<OwnApplication | undefined>(actor, "volunteer", async (context, within) => {
        const application = await find(context, within, id);
        return application && { application };
      }),
    listOwn: (actor: Actor | undefined, page: number, which?: Which) =>
      list(actor, "volunteer", page, which),
    countOwn: (actor: Actor | undefined) => count(actor, "volunteer"),

    candidate: (actor: Actor | undefined, id: string) =>
      asking<Candidate | undefined>(actor, "host", async (context, within) => {
        const application = await find(context, within, id);
        if (!application) return undefined;
        const shared = CONTACT_SHARED_STATUSES.includes(application.status);
        return { application, contact: shared ? await contactOf(context, application) : undefined };
      }),
    listCandidates: (actor: Actor | undefined, page: number, which?: Which) =>
      list(actor, "host", page, which),
    countCandidates: (actor: Actor | undefined) => count(actor, "host"),

    forReview: (actor: Actor | undefined, id: string) =>
      readWithin(
        transaction,
        actor,
        (_, who) => asAdmin(who),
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
      list(actor, "admin", page, which),
    countOverview: (actor: Actor | undefined) => count(actor, "admin"),
  };
}
