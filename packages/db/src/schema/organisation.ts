// Host organisations, the conditions they accept, and their agreements to them
// (docs/03 §1).
import { MEMBER_ROLES, ORGANISATION_STATUSES, type Answers } from "@travelkind/core";
import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import { changeable, createdAt, holdsOneOf, id, moment } from "./columns";
import { user } from "./identity";

// The answers on the organisation form, and the version of the form they were
// last saved under.
const details = () => ({
  details: jsonb("details").$type<Answers>().notNull(),
  detailsFieldSetVersion: integer("details_field_set_version").notNull(),
});

// Words where some must be given.
const written = (column: AnyPgColumn) => sql`${column} ~ '\\S'`;

export const organisation = pgTable(
  "organisation",
  {
    ...changeable(),
    status: text("status", { enum: ORGANISATION_STATUSES }).notNull(),
    ...details(),
    // When it first became active.
    activatedAt: moment("activated_at"),
  },
  (table) => [
    check("organisation_status_known", holdsOneOf(table.status, ORGANISATION_STATUSES)),
    check(
      "organisation_active_since",
      sql`(${table.status} = 'active') = (${table.activatedAt} IS NOT NULL)`,
    ),
  ],
);

export const organisationMember = pgTable(
  "organisation_member",
  {
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id),
    memberRole: text("member_role", { enum: MEMBER_ROLES }).notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.organisationId, table.userId] }),
    // One organisation for each person, in the MVP.
    unique("organisation_member_one_each").on(table.userId),
    check("organisation_member_role_known", holdsOneOf(table.memberRole, MEMBER_ROLES)),
  ],
);

// A version of the Host conditions. Its words never change: a trigger in a
// migration refuses a statement that would.
export const conditionsVersion = pgTable(
  "conditions_version",
  {
    ...changeable(),
    label: text("label").notNull(),
    bodyMarkdown: text("body_markdown").notNull(),
    publishedAt: moment("published_at").notNull().defaultNow(),
    // The one a Host is asked to accept.
    isCurrent: boolean("is_current").notNull().default(false),
  },
  (table) => [
    uniqueIndex("conditions_version_one_current")
      .on(table.isCurrent)
      .where(sql`${table.isCurrent}`),
    check("conditions_version_label_written", written(table.label)),
    check("conditions_version_body_written", written(table.bodyMarkdown)),
  ],
);

// A signature. Rows are only ever added: triggers in a migration refuse
// statements that change or remove them.
export const hostAgreement = pgTable(
  "host_agreement",
  {
    id: id(),
    organisationId: uuid("organisation_id")
      .notNull()
      .references(() => organisation.id),
    conditionsVersionId: uuid("conditions_version_id")
      .notNull()
      .references(() => conditionsVersion.id),
    signatoryName: text("signatory_name").notNull(),
    acknowledged: boolean("acknowledged").notNull(),
    signedByUserId: uuid("signed_by_user_id")
      .notNull()
      .references(() => user.id),
    signedAt: moment("signed_at").notNull().defaultNow(),
    // A copy of the answers as they were signed.
    ...details(),
  },
  (table) => [
    unique("host_agreement_once").on(table.organisationId, table.conditionsVersionId),
    check("host_agreement_signatory_written", written(table.signatoryName)),
    check("host_agreement_acknowledged", sql`${table.acknowledged}`),
  ],
);
