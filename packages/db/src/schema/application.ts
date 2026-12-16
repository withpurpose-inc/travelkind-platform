// Applications to placements, and what Admin writes about them (docs/03 §3).
import { APPLICATION_STATUSES, type Answers } from "@travelkind/core";
import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { changeable, createdAt, holdsOneOf, id, moment } from "./columns";
import { user } from "./identity";
import { placement, placementSubmission } from "./placement";

export const application = pgTable(
  "application",
  {
    ...changeable(),
    placementId: uuid("placement_id")
      .notNull()
      .references(() => placement.id),
    volunteerId: uuid("volunteer_id")
      .notNull()
      .references(() => user.id),
    number: integer("number").notNull().generatedAlwaysAsIdentity().unique(),
    // Every status the app will have, so that payment adds moves, not columns.
    status: text("status", { enum: APPLICATION_STATUSES }).notNull().default("draft"),
    // Every answer on the application form. Never public.
    answers: jsonb("answers").$type<Answers>().notNull(),
    fieldSetVersion: integer("field_set_version").notNull(),
    // The approved submission of the placement that was applied to.
    placementSubmissionId: uuid("placement_submission_id").notNull(),
    submittedAt: moment("submitted_at"),
    hostDecidedAt: moment("host_decided_at"),
    volunteerDecidedAt: moment("volunteer_decided_at"),
    decisionMessage: text("decision_message"),
  },
  (table) => [
    // One application to a placement for each Volunteer, whatever came of it (O12).
    unique("application_once_per_placement").on(table.placementId, table.volunteerId),
    index("application_by_volunteer").on(table.volunteerId),
    check("application_status_known", holdsOneOf(table.status, APPLICATION_STATUSES)),
    // A draft has been sent to no one, and nothing else is a draft.
    check(
      "application_sent_unless_draft",
      sql`(${table.status} = 'draft') = (${table.submittedAt} IS NULL)`,
    ),
    // Only what was sent can be decided on.
    check(
      "application_decided_when_sent",
      sql`${table.hostDecidedAt} IS NULL OR ${table.submittedAt} IS NOT NULL`,
    ),
    check(
      "application_refusal_explained",
      sql`${table.status} <> 'not_selected' OR ${table.decisionMessage} IS NOT NULL`,
    ),
    // Only a version of the placement that was its own.
    foreignKey({
      name: "application_placement_submission_own",
      columns: [table.placementSubmissionId, table.placementId],
      foreignColumns: [placementSubmission.id, placementSubmission.placementId],
    }),
  ],
);

// What Admin writes about an application: Admin alone ever reads it.
export const applicationSupportNote = pgTable(
  "application_support_note",
  {
    id: id(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => application.id),
    adminUserId: uuid("admin_user_id")
      .notNull()
      .references(() => user.id),
    body: text("body").notNull(),
    createdAt: createdAt(),
  },
  (table) => [index("application_support_note_by_application").on(table.applicationId)],
);
