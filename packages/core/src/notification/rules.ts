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
  // What it carries signs the person in, or shows an address is theirs, so it is
  // saved with the sending job only, and the message goes by a queue of its own (docs/02, ADR-08).
  signsIn?: true;
}>;

export const NOTIFICATION_RULES = {
  "account.code_requested": {
    to: { volunteer: "action", host_member: "action", admin: "action" },
    carries: "code",
    signsIn: true,
  },
  "account.new_email_code": {
    to: { volunteer: "action", host_member: "action", admin: "action" },
    carries: "code",
    signsIn: true,
  },
  // To the address an account has left, so that its owner hears of it.
  "account.email_changed": {
    to: { volunteer: "information", host_member: "information", admin: "information" },
  },
  "admin.invited": { to: { admin: "action" }, carries: "link", signsIn: true },
  "organisation.details_completed": { to: { host_member: "information" }, carries: "link" },
  "host.activated": { to: { host_member: "information" }, carries: "link" },
  "placement.submitted": { to: { host_member: "information", admin: "action" }, carries: "link" },
  "placement.changes_requested": { to: { host_member: "action" }, carries: "link" },
  "placement.published": { to: { host_member: "information" }, carries: "link" },
  "application.submitted": {
    to: { volunteer: "information", host_member: "action", admin: "information" },
    carries: "link",
  },
  "application.selected": {
    to: { volunteer: "action", admin: "information" },
    carries: "link",
  },
  "application.not_selected": {
    to: { volunteer: "information", admin: "information" },
    carries: "link",
  },
  // The Volunteer only where the fee is due at once: the caller leaves out their
  // address otherwise.
  "application.committed": {
    to: { volunteer: "action", host_member: "information", admin: "information" },
    carries: "link",
  },
  "application.declined": {
    to: { host_member: "information", admin: "information" },
    carries: "link",
  },
  "application.withdrawn": {
    to: { host_member: "information", admin: "information" },
    carries: "link",
  },
  // An operator's check that mail is delivered (docs/02, ADR-08).
  "system.test_email": { to: { admin: "information" } },
} as const satisfies Readonly<Record<string, Rule>>;

export type NotificationEvent = keyof typeof NOTIFICATION_RULES;

export type SignInEvent = {
  [Event in NotificationEvent]: (typeof NOTIFICATION_RULES)[Event] extends { signsIn: true }
    ? Event
    : never;
}[NotificationEvent];

const RULES: Readonly<Record<string, Rule>> = NOTIFICATION_RULES;

// The templates of the messages that sign someone in.
export const SIGN_IN_TEMPLATES: ReadonlyArray<string> = Object.keys(RULES).filter(
  (event) => RULES[event].signsIn,
);

// What is asked of a recipient the event's rule names.
export const purposeFor = (event: NotificationEvent, role: string) => RULES[event].to[role];

// What the message of this template carries. Nothing is known of a template that
// no event has.
export const carriedBy = (templateKey: string): Carried | undefined => RULES[templateKey]?.carries;
