// Where the record of changes is kept. packages/db implements this.
import type { TransactionContext } from "../ports";
import type { AuditEvent } from "./model";

export interface AuditLog<Role extends string> {
  // Adds the event, in the transaction that makes the change it tells of. Events
  // are never changed or removed.
  record(context: TransactionContext, event: AuditEvent<Role>): Promise<void>;
}
