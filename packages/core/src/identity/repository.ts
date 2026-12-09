// Where people are kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { AuthIdentity, ProviderSubject, User, UserDraft } from "./model";
import type { Role } from "./roles";

export interface UserRepository {
  // Saves a new user, or answers with nothing when the address or the ID is
  // taken.
  add(context: TransactionContext, draft: UserDraft): Promise<User | undefined>;
  find(context: TransactionContext, id: string): Promise<User | undefined>;
  findByEmail(context: TransactionContext, email: string): Promise<User | undefined>;
  // Notes that the person has shown the address is theirs. Does nothing when
  // that is noted already. Refused as a stale write when the user changed after
  // being read.
  markEmailVerified(context: TransactionContext, read: User): Promise<void>;
  // Sets the name, or removes it. Refused as a stale write when the user changed
  // after being read.
  setName(context: TransactionContext, read: User, name: string | undefined): Promise<void>;
  // Moves the user to an address they have proven. Refused as a stale write when
  // the user changed after being read.
  setEmail(context: TransactionContext, read: User, email: string): Promise<void>;
  rolesOf(context: TransactionContext, userId: string): Promise<ReadonlyArray<Role>>;
  // Everyone who holds the role.
  holding(context: TransactionContext, role: Role): Promise<ReadonlyArray<User>>;
  // Whether anyone at all holds the role.
  anyoneHolds(context: TransactionContext, role: Role): Promise<boolean>;
  // Whether the role was added: false when the user holds it already.
  grantRole(context: TransactionContext, userId: string, role: Role): Promise<boolean>;
}

export interface AuthIdentityRepository {
  // Whether the link was saved: false when the subject is linked already, to
  // this user or another. A link is never moved.
  link(context: TransactionContext, identity: AuthIdentity): Promise<boolean>;
  userIdOf(context: TransactionContext, subject: ProviderSubject): Promise<string | undefined>;
}
