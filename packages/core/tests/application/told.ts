// The people applications concern, and the messages told to them, kept in memory.
import {
  tellOfApplication,
  type NotificationDraft,
  type OrganisationRepository,
  type PlacementRepository,
  type Role,
  type User,
  type UserRepository,
} from "../../src";
import { ADMIN, idOf } from "../placement/memory";
import { notingJobQueue } from "../ports/noting-job-queue";

// A second Admin: every one of them is told.
export const ADMINS: ReadonlyArray<string> = [ADMIN.userId, idOf(990)];

// Where each message of a test leads.
export const LINKS = {
  volunteer: "https://app.example.test/volunteer",
  host_member: "https://app.example.test/host",
  admin: "https://app.example.test/admin",
} as const;

// Who has a name: the others are known by their address alone.
export const NAMES: Readonly<Record<string, string>> = { [ADMINS[1]]: "Second Admin" };

export const addressOf = (userId: string) => `${userId}@example.test`;

export function told(
  placements: Pick<PlacementRepository, "find">,
  organisations: Pick<OrganisationRepository, "find">,
  // Accounts that are gone.
  gone: ReadonlySet<string> = new Set(),
) {
  const messages: NotificationDraft<Role>[] = [];
  const user = (id: string): User => ({
    id,
    version: 1,
    email: addressOf(id),
    name: NAMES[id],
    createdAt: new Date(0),
  });
  const users: Pick<UserRepository, "find" | "holding"> = {
    find: async (_, id) => (gone.has(id) ? undefined : user(id)),
    holding: async () => ADMINS.map(user),
  };
  const { jobs, enqueue } = notingJobQueue();
  const tell = tellOfApplication({
    users,
    placements,
    organisations,
    notifications: { add: async (_, draft) => `n${messages.push(draft)}` },
    jobs,
  });
  const messagesOf = (event: string) => messages.filter(({ eventType }) => eventType === event);
  return { users, tell, messages, messagesOf, enqueue };
}
