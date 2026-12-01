// The record of who did what (docs/03 §6).

// The actor recorded when no person acted, as for a webhook or a job.
export const SYSTEM_ACTOR = "system" as const;

// What a record held before or after, field by field.
type AuditDetail = Readonly<Record<string, string | number | boolean | null>>;

// Who acted: a person, named and in one of their roles, or the system. The
// caller names the role: roles belong to identity, which this feature does not
// import.
export type AuditActor<Role extends string> =
  | Readonly<{ actorRole: Role; actorUserId: string }>
  | Readonly<{ actorRole: typeof SYSTEM_ACTOR; actorUserId?: undefined }>;

export type AuditEvent<Role extends string> = AuditActor<Role> &
  Readonly<{
    // Recording another event with the same ID adds nothing.
    id?: string;
    action: string;
    entityType: string;
    entityId: string;
    before?: AuditDetail;
    after?: AuditDetail;
  }>;
