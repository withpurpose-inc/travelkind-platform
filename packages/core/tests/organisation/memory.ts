// Organisations and the audit record kept in memory, and a transaction to write
// them in. Also the people and the form the tests share.
import {
  StaleWriteError,
  transactionHandles,
  type Actor,
  type AuditEvent,
  type AuditLog,
  type Organisation,
  type OrganisationRepository,
  type OrganisationStatus,
  type Role,
  type Transaction,
} from "../../src";
import { form as madeUp } from "../content/made-up-form";

// The made-up form, standing in for the organisation form.
export const FORM = { ...madeUp, key: "organisation_details" } as const;
// Everything the made-up form requires for signing.
export const COMPLETE = { name: "Made-up Trust", agreed: true, constructor: "A builder" };

export const actor = (userId: string, ...roles: Role[]): Actor => ({
  userId,
  roles,
  emailVerified: true,
});

export const HOST = actor("host", "host_member");
export const OTHER_HOST = actor("other", "host_member");
export const ADMIN = actor("admin", "admin");
export const VOLUNTEER = actor("volunteer", "volunteer");

export const idOf = (number: number) =>
  `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`;

export const organisation = (changes: Partial<Organisation> = {}): Organisation => ({
  id: idOf(1),
  version: 1,
  status: "draft",
  details: {},
  detailsFormVersion: FORM.version,
  memberIds: [HOST.userId],
  ...changes,
});

// Who may not do what only an Admin may: no one signed in, a Host, a Volunteer.
export const NOT_ADMINS: ReadonlyArray<readonly [string, Actor | undefined]> = [
  ["nobody", undefined],
  ["a Host", HOST],
  ["a Volunteer", actor("v", "volunteer")],
];

export function inMemory(...held: Organisation[]) {
  const saved = new Map(held.map((each) => [each.id, each]));
  const events: AuditEvent<Role>[] = [];
  // What the repository was asked, in order.
  const calls: string[] = [];
  const handles = transactionHandles<symbol>();
  const transaction: Transaction = { run: (work) => handles.use(Symbol("open"), work) };
  const ofMember = (userId: string) =>
    [...saved.values()].find(({ memberIds }) => memberIds.includes(userId));
  const organisations: OrganisationRepository = {
    lockMember: async (_, userId) => void calls.push(`lock ${userId}`),
    async ofMember(_, userId) {
      calls.push(`of ${userId}`);
      return ofMember(userId);
    },
    async find(_, scope, id) {
      calls.push(`find ${scope.kind}`);
      if (scope.kind === "host" && scope.organisationId !== id) return undefined;
      return saved.get(id);
    },
    async create(_, ownerId, values) {
      const made = { ...values, id: idOf(saved.size + 1), version: 1, memberIds: [ownerId] };
      saved.set(made.id, made);
      return made;
    },
    async save(_, read, values) {
      if (saved.get(read.id)?.version !== read.version) throw new StaleWriteError();
      const changed = { ...read, ...values, version: read.version + 1 };
      saved.set(read.id, changed);
      return changed;
    },
    async findMany(_, ids) {
      return ids.flatMap((id) => saved.get(id) ?? []);
    },
    async listPage(_, { limit, offset }) {
      return [...saved.values()].reverse().slice(offset, offset + limit);
    },
    async countByStatus() {
      const counts: Partial<Record<OrganisationStatus, number>> = {};
      for (const { status } of saved.values()) counts[status] = (counts[status] ?? 0) + 1;
      return counts;
    },
    async activate(_, read) {
      if (saved.get(read.id)?.version !== read.version) throw new StaleWriteError();
      const changed = {
        ...read,
        status: "active" as const,
        activatedAt: new Date("2030-01-01T00:00:00Z"),
        version: read.version + 1,
      };
      saved.set(read.id, changed);
      return changed;
    },
    async lockUnsigned() {
      calls.push("lock unsigned");
      return [...saved.values()].filter(({ status }) => status !== "active");
    },
  };
  const audit: AuditLog<Role> = { record: async (_, event) => void events.push(event) };
  return { transaction, organisations, audit, saved, events, calls };
}
