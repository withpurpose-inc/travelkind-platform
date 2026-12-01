// Who is told of each event, and what each message carries (docs/05). A
// recipient that TravelKind rejects is removed here.
import type { NotificationPurpose } from "./model";

// What a message carries besides its words: a code to type in, or a link to the
// app. The caller supplies it in the notification's data, under this name.
export type Carried = "code" | "link";

type Rule = Readonly<{
  // The roles told, and for each whether it is asked to do something. Roles are
  // identity's, which this feature does not import: a test holds the two
  // together.
  to: Readonly<Record<string, NotificationPurpose>>;
  carries?: Carried;
}>;

export const NOTIFICATION_RULES = {
  "account.code_requested": {
    to: { volunteer: "action", host_member: "action", admin: "action" },
    carries: "code",
  },
  "admin.invited": { to: { admin: "action" }, carries: "link" },
  "organisation.details_completed": { to: { host_member: "information" }, carries: "link" },
  "host.activated": { to: { host_member: "information" }, carries: "link" },
  // An operator's check that mail is delivered (docs/02, ADR-08).
  "system.test_email": { to: { admin: "information" } },
} as const satisfies Readonly<Record<string, Rule>>;

export type NotificationEvent = keyof typeof NOTIFICATION_RULES;

// What the message of this template carries. Nothing is known of a template that
// no event has.
export const carriedBy = (templateKey: string): Carried | undefined =>
  (NOTIFICATION_RULES as Readonly<Record<string, Rule>>)[templateKey]?.carries;
