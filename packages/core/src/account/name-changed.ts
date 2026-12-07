// The record that a person's name changed. It holds neither name: the record is
// never changed or removed, and a person may ask for their details to be.
import type { AuditActor, AuditEvent } from "../audit";
import type { Role } from "../identity";

export const nameChanged = (by: AuditActor<Role>, userId: string): AuditEvent<Role> => ({
  ...by,
  action: "user.name_changed",
  entityType: "user",
  entityId: userId,
});
