// Placements and each submission of them (docs/03 §2).
import {
  PLACEMENT_DECISIONS,
  PLACEMENT_STATUSES,
  type Answers,
  type ImageSnapshot,
} from "@travelkind/core";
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
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { changeable, holdsOneOf, id, moment } from "./columns";
import { user } from "./identity";
import { organisation } from "./organisation";

// The answers on the placement form, and the version of the form they were
// saved under.
const answered = () => ({
  answers: jsonb("answers").$type<Answers>().notNull(),
  fieldSetVersion: integer("field_set_version").notNull(),
});

export const placement = pgTable(
  "placement",
  {
    ...changeable(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    number: integer("number").notNull().generatedAlwaysAsIdentity().unique(),
    status: text("status", { enum: PLACEMENT_STATUSES }).notNull().default("draft"),
    ...answered(),
    currentSubmissionId: uuid("current_submission_id"),
    publishedSubmissionId: uuid("published_submission_id"),
    slug: text("slug").unique(),
  },
  (table) => [
    index("placement_by_organisation").on(table.organisationId),
    // What an image of the placement refers to, to be of the same organisation.
    unique("placement_of_organisation").on(table.id, table.organisationId),
    check("placement_status_known", holdsOneOf(table.status, PLACEMENT_STATUSES)),
    // A draft has sent nothing, unless it is a revision of what is published: the
    // latest submission is then the one that was approved.
    check(
      "placement_submitted_unless_draft",
      sql`(${table.status} = 'draft') = (${table.currentSubmissionId} IS NULL)
        OR (${table.status} = 'draft' AND ${table.publishedSubmissionId} IS NOT NULL)`,
    ),
    // Published or archived, it has been published; a revision is of one that has.
    check(
      "placement_published_with_address",
      sql`(${table.status} NOT IN ('published', 'archived') OR ${table.publishedSubmissionId} IS NOT NULL)
        AND (${table.publishedSubmissionId} IS NULL) = (${table.slug} IS NULL)`,
    ),
    // Only a submission of its own.
    ...[table.currentSubmissionId, table.publishedSubmissionId].map((column: AnyPgColumn) =>
      foreignKey({
        name: `placement_${column.name}_own`,
        columns: [column, table.id],
        foreignColumns: [placementSubmission.id, placementSubmission.placementId],
      }),
    ),
  ],
);

// What was submitted never changes: a trigger in a migration refuses a statement
// that would. What was said and decided about it is written afterwards.
export const placementSubmission = pgTable(
  "placement_submission",
  {
    id: id(),
    placementId: uuid("placement_id")
      .notNull()
      .references((): AnyPgColumn => placement.id),
    submittedBy: uuid("submitted_by")
      .notNull()
      .references(() => user.id),
    submittedAt: moment("submitted_at").notNull().defaultNow(),
    ...answered(),
    // The images it was sent with, as they were.
    images: jsonb("media_snapshot").$type<ReadonlyArray<ImageSnapshot>>().notNull().default([]),
    decision: text("decision", { enum: PLACEMENT_DECISIONS }),
    decidedBy: uuid("decided_by").references(() => user.id),
    decidedAt: moment("decided_at"),
    messageToHost: text("message_to_host"),
    internalNote: text("internal_note"),
  },
  (table) => [
    // What the placement's own keys refer to.
    unique("placement_submission_of_placement").on(table.id, table.placementId),
    index("placement_submission_by_placement").on(table.placementId),
    check("placement_submission_decision_known", holdsOneOf(table.decision, PLACEMENT_DECISIONS)),
    check(
      "placement_submission_decided",
      sql`(${table.decision} IS NULL) = (${table.decidedBy} IS NULL)
        AND (${table.decision} IS NULL) = (${table.decidedAt} IS NULL)`,
    ),
    check(
      "placement_submission_changes_explained",
      sql`${table.decision} IS DISTINCT FROM 'changes_requested' OR ${table.messageToHost} IS NOT NULL`,
    ),
  ],
);
