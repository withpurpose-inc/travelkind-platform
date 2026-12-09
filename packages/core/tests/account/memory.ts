// What the use cases of signing in need, in memory: people, a stand-in auth
// provider that answers as it is told, and a record of what was asked of each.
import { vi } from "vitest";
import {
  StaleWriteError,
  transactionHandles,
  type AccountDependencies,
  type AdminInvitation,
  type AuditEvent,
  type AuthProvider,
  type Cookie,
  type NotificationDraft,
  type RateLimit,
  type Role,
  type Transaction,
  type TransactionContext,
  type User,
} from "../../src";

export const NOW = new Date("2026-12-01T10:00:00Z");
export const CODE = "123456";
export const CLIENT = "203.0.113.7";

export const cookie = (name: string, value: string): Cookie => ({
  name,
  value,
  path: "/",
  httpOnly: true,
  secure: true,
  sameSite: "lax",
});

// What the provider answers a right code with, and signing out.
export const NEW_SESSION = cookie("session", "new");
export const DROPPED = cookie("session", "");

type Person = Readonly<{
  email: string;
  roles?: Role[];
  verified?: boolean;
  subject?: string;
  name?: string;
}>;

function stubProvider(accounts: Map<string, string>) {
  return {
    name: "stub",
    addAccount: vi.fn<AuthProvider["addAccount"]>(async (email) => {
      const subject = accounts.get(email) ?? `subject-${accounts.size + 1}`;
      accounts.set(email, subject);
      return subject;
    }),
    newCode: vi.fn<AuthProvider["newCode"]>(async (email) =>
      accounts.has(email) ? CODE : undefined,
    ),
    signIn: vi.fn<AuthProvider["signIn"]>(async (_, code) =>
      code === CODE ? { outcome: "signed-in", cookies: [NEW_SESSION] } : { outcome: "refused" },
    ),
    session: vi.fn<AuthProvider["session"]>(async () => undefined),
    signOut: vi.fn<AuthProvider["signOut"]>(async () => [DROPPED]),
    startSecondStep: vi.fn<AuthProvider["startSecondStep"]>(async () => undefined),
    confirmSecondStep: vi.fn<AuthProvider["confirmSecondStep"]>(async () => undefined),
    passSecondStep: vi.fn<AuthProvider["passSecondStep"]>(async () => undefined),
    newAddressCode: vi.fn<AuthProvider["newAddressCode"]>(async () => CODE),
    changeAddress: vi.fn<AuthProvider["changeAddress"]>(async (_, __, code) =>
      code === CODE ? [NEW_SESSION] : undefined,
    ),
    endOtherSessions: vi.fn<AuthProvider["endOtherSessions"]>(async () => true),
    renewBackupCodes: vi.fn<AuthProvider["renewBackupCodes"]>(async () => undefined),
    removeSecondStep: vi.fn<AuthProvider["removeSecondStep"]>(async () => false),
    resetSecondStep: vi.fn<AuthProvider["resetSecondStep"]>(async () => false),
  };
}

// The people given are the app's already, and those with a subject are linked.
export function inMemory(...people: Person[]) {
  const handles = transactionHandles<symbol>();
  // What was saved of users is undone when the work fails, as a database would.
  const transaction: Transaction = {
    async run(work) {
      const before = new Map(saved);
      try {
        return await handles.use(Symbol("open"), work);
      } catch (error) {
        saved.clear();
        for (const [id, user] of before) saved.set(id, user);
        throw error;
      }
    },
  };
  const saved = new Map<string, User>();
  const roles = new Map<string, Role[]>();
  const links = new Map<string, string>();
  const accounts = new Map<string, string>();
  people.forEach(({ email, roles: held = [], verified = true, subject, name }, index) => {
    const id = `u${index + 1}`;
    const emailVerifiedAt = verified ? NOW : undefined;
    saved.set(id, { id, version: 1, createdAt: NOW, email, emailVerifiedAt, name });
    roles.set(id, held);
    if (!subject) return;
    links.set(subject, id);
    accounts.set(email, subject);
  });
  const byEmail = (email: string) => [...saved.values()].find((user) => user.email === email);

  const users: AccountDependencies["users"] = {
    async add(context, { email }) {
      handles.stateOf(context);
      if (byEmail(email)) return undefined;
      const user = { id: `u${saved.size + 1}`, version: 1, createdAt: NOW, email };
      saved.set(user.id, user);
      return user;
    },
    async find(context, id) {
      handles.stateOf(context);
      return saved.get(id);
    },
    async findByEmail(context, email) {
      handles.stateOf(context);
      return byEmail(email);
    },
    async markEmailVerified(context, read) {
      handles.stateOf(context);
      if (read.emailVerifiedAt) return;
      if (saved.get(read.id)?.version !== read.version) throw new StaleWriteError();
      saved.set(read.id, { ...read, version: read.version + 1, emailVerifiedAt: NOW });
    },
    async setName(context, read, name) {
      handles.stateOf(context);
      if (saved.get(read.id)?.version !== read.version) throw new StaleWriteError();
      saved.set(read.id, { ...read, version: read.version + 1, name });
    },
    async setEmail(context, read, email) {
      handles.stateOf(context);
      if (saved.get(read.id)?.version !== read.version) throw new StaleWriteError();
      saved.set(read.id, { ...read, version: read.version + 1, email, emailVerifiedAt: NOW });
    },
    async rolesOf(context, id) {
      handles.stateOf(context);
      return roles.get(id) ?? [];
    },
    async holding(context, role) {
      handles.stateOf(context);
      const held = [...saved.values()];
      return held.filter((user) => roles.get(user.id)?.includes(role));
    },
    async anyoneHolds(context, role) {
      handles.stateOf(context);
      return [...roles.values()].some((held) => held.includes(role));
    },
    async grantRole(context, id, role) {
      handles.stateOf(context);
      const held = roles.get(id) ?? [];
      if (held.includes(role)) return false;
      roles.set(id, [...held, role]);
      return true;
    },
  };
  const identities: AccountDependencies["identities"] = {
    async link(context, { subject, userId }) {
      handles.stateOf(context);
      if (links.has(subject)) return false;
      links.set(subject, userId);
      return true;
    },
    async userIdOf(context, { subject }) {
      handles.stateOf(context);
      return links.get(subject);
    },
  };
  // Admin invitations by ID, in the order they were made.
  const invites = new Map<string, AdminInvitation>();
  const invitations: AccountDependencies["invitations"] = {
    async add(context, { email, invitedBy, expiresAt }) {
      handles.stateOf(context);
      const taken = [...invites.values()].some(
        (one) => one.email === email && one.status === "pending",
      );
      if (taken) return undefined;
      const invitation = {
        id: `i${invites.size + 1}`,
        email,
        invitedBy,
        createdAt: NOW,
        expiresAt,
        status: "pending",
      } as const;
      invites.set(invitation.id, invitation);
      return invitation;
    },
    async findPending(context, email) {
      handles.stateOf(context);
      return [...invites.values()].find((one) => one.email === email && one.status === "pending");
    },
    async list(context, limit) {
      handles.stateOf(context);
      return [...invites.values()].reverse().slice(0, limit);
    },
    async settle(context, id, status, at) {
      handles.stateOf(context);
      const found = invites.get(id);
      if (found?.status !== "pending") return false;
      invites.set(id, { ...found, status, settledAt: at });
      return true;
    },
  };
  const events: AuditEvent<Role>[] = [];
  const messages: NotificationDraft<Role>[] = [];
  // Every attempt counted, and which are to be refused.
  const counted: { key: string; limit: RateLimit }[] = [];
  const refusing: ((key: string) => boolean)[] = [];
  const auth = stubProvider(accounts);
  const dependencies = {
    auth,
    transaction,
    users,
    identities,
    invitations,
    limiter: {
      admit: vi.fn(async (key: string, limit: RateLimit) => {
        counted.push({ key, limit });
        return !refusing.some((refuses) => refuses(key));
      }),
    },
    notifications: {
      add: vi.fn(async (context: TransactionContext, draft: NotificationDraft<Role>) => {
        handles.stateOf(context);
        messages.push(draft);
        return `n${messages.length}`;
      }),
    },
    jobs: { enqueue: vi.fn(), work: vi.fn(), drain: vi.fn() },
    audit: {
      async record(context: TransactionContext, event: AuditEvent<Role>) {
        handles.stateOf(context);
        events.push(event);
      },
    },
    onMessageQueued: vi.fn(),
    now: () => NOW,
  } satisfies AccountDependencies;
  return {
    ...dependencies,
    saved,
    roles,
    links,
    accounts,
    invites,
    events,
    messages,
    counted,
    refusing,
  };
}

export type Memory = ReturnType<typeof inMemory>;

// One person, signed in just now with the provider.
export function signedInPerson(email: string, roles: Role[], secondStepSetUp: boolean) {
  const memory = inMemory({ email, roles, subject: "subject-1" });
  memory.auth.session.mockResolvedValue({
    subject: "subject-1",
    email,
    signedInAt: NOW,
    secondStepSetUp,
  });
  return memory;
}
