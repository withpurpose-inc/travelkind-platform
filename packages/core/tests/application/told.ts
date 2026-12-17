// The people applications concern, and the messages told to them, kept in memory.
import {
  tellOfApplication,
  type NotificationDraft,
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

export const addressOf = (userId: string) => `${userId}@example.test`;

export function told(
  placements: Pick<PlacementRepository, "findSubmission">,
  // Accounts that are gone.
  gone: ReadonlySet<string> = new Set(),
) {
  const messages: NotificationDraft<Role>[] = [];
  const user = (id: string): User => ({
    id,
    version: 1,
    email: addressOf(id),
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
    notifications: { add: async (_, draft) => `n${messages.push(draft)}` },
    jobs,
  });
  const messagesOf = (event: string) => messages.filter(({ eventType }) => eventType === event);
  return { users, tell, messages, messagesOf, enqueue };
}
