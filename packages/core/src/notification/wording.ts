// The words of each event's email are content TravelKind edits (docs/05, 03 §4).
// These are what a database starts with: marked placeholders, never wording
// that could pass for TravelKind's.
import { toBeSupplied } from "../placeholder";
import { NOTIFICATION_RULES, type NotificationEvent } from "./rules";

// What each email is, said to whoever supplies its words.
const DESCRIPTIONS: Readonly<Record<NotificationEvent, string>> = {
  "account.code_requested": "the email that carries a sign-in code",
  "account.new_email_code": "the email that carries the code for a new email address",
  "account.email_changed": "the email to the old address after an account's address is changed",
  "admin.invited": "the email that invites an Admin",
  "organisation.details_completed": "the email after organisation details are completed",
  "host.activated": "the email after the Host conditions are signed",
  "placement.submitted": "the email after a placement is submitted for review",
  "placement.changes_requested": "the email that tells a Host what TravelKind asked to change",
  "placement.published": "the email that tells a Host that a placement is public",
  "application.submitted": "the email after an application is sent",
  "application.selected": "the email that tells a Volunteer they are selected",
  "application.not_selected": "the email that tells a Volunteer they are not selected",
  "application.committed": "the email after a Volunteer commits to a placement",
  "application.declined": "the email after a Volunteer declines a place",
  "application.withdrawn": "the email after a Volunteer withdraws an application",
  "system.test_email": "the operator's test email",
};

// The content blocks that hold the words of one template.
export const emailBlockKeys = (templateKey: string) => ({
  subject: `email.${templateKey}.subject`,
  body: `email.${templateKey}.body`,
});

export const defaultEmailBlocks = () =>
  (Object.keys(NOTIFICATION_RULES) as NotificationEvent[]).flatMap((event) => {
    const keys = emailBlockKeys(event);
    return [
      { key: keys.subject, body: toBeSupplied("Subject", DESCRIPTIONS[event]) },
      { key: keys.body, body: toBeSupplied("Body", DESCRIPTIONS[event]) },
    ];
  });
