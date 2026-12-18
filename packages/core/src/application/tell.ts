// Telling those an application concerns of what happened to it (docs/05). The
// recipient rules say who is told and what is asked of them; the caller says
// where each message leads, and a role it gives no address is not told.
import type { Role, User, UserRepository } from "../identity";
import {
  NOTIFICATION_RULES,
  queueToUser,
  type NotificationDetails,
  type NotificationEvent,
  type NotificationRepository,
} from "../notification";
import type { OrganisationRepository } from "../organisation";
import type { PlacementRepository } from "../placement";
import type { JobQueue, TransactionContext } from "../ports";
import type { Application } from "./model";
import { referenceOf } from "./reference";

export type ApplicationEvent = Extract<NotificationEvent, `application.${string}`>;

type Told<Event extends ApplicationEvent> = Extract<
  keyof (typeof NOTIFICATION_RULES)[Event]["to"],
  Role
>;

// Where each message of an event leads, by who is told. The web app's to say.
export type LinksTo<Event extends ApplicationEvent> = Readonly<Record<Told<Event>, string>>;

type Dependencies = Readonly<{
  users: Pick<UserRepository, "find" | "holding">;
  notifications: Pick<NotificationRepository<Role>, "add">;
  jobs: JobQueue;
  placements: Pick<PlacementRepository, "find">;
  organisations: Pick<OrganisationRepository, "find">;
}>;

// The Host is told of each application on its organisation's behalf, whoever of
// the organisation is its member now: not read for a person, so by every scope.
const EVERYONE = { kind: "admin" } as const;

type Telling<Event extends ApplicationEvent> = Readonly<{
  event: Event;
  application: Application;
  links: Partial<LinksTo<Event>>;
  // What the Host wrote to the Volunteer: in the Volunteer's message alone, as
  // anyone else reads it in the app.
  toVolunteer?: string;
}>;

export function tellOfApplication({
  users,
  notifications,
  jobs,
  placements,
  organisations,
}: Dependencies) {
  const one = async (context: TransactionContext, id: string) => {
    const user = await users.find(context, id);
    return user ? [user] : [];
  };
  const holders: Readonly<
    Record<
      Role,
      (context: TransactionContext, application: Application) => Promise<ReadonlyArray<User>>
    >
  > = {
    volunteer: (context, { volunteerId }) => one(context, volunteerId),
    // Every member of the organisation the placement belongs to, as it is now:
    // the placement is read whatever its state, so that they are still told once
    // it is taken down.
    host_member: async (context, { placementId }) => {
      const placed = await placements.find(context, EVERYONE, placementId);
      const host = placed && (await organisations.find(context, EVERYONE, placed.organisationId));
      const members: User[] = [];
      for (const id of host?.memberIds ?? []) members.push(...(await one(context, id)));
      return members;
    },
    admin: (context) => users.holding(context, "admin"),
  };

  return async <Event extends ApplicationEvent>(
    context: TransactionContext,
    { event, application, links, toVolunteer }: Telling<Event>,
  ): Promise<void> => {
    const to: Readonly<Partial<Record<Role, string>>> = links;
    const reference = referenceOf(application.number);
    for (const role of Object.keys(NOTIFICATION_RULES[event].to) as Role[]) {
      const link = to[role];
      if (!link) continue;
      const details: NotificationDetails = {
        reference,
        ...(role === "volunteer" && toVolunteer !== undefined ? { message: toVolunteer } : {}),
      };
      for (const user of await holders[role](context, application)) {
        await queueToUser({ notifications, jobs }, context, {
          event,
          role,
          to: user,
          // Once for each: an application takes each of these steps once.
          dedupeKey: `${event}:${application.id}:${role}:${user.id}`,
          data: { link, ...details },
        });
      }
    }
  };
}

export type TellOfApplication = ReturnType<typeof tellOfApplication>;
