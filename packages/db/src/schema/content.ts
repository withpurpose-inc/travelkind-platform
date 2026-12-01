// Content that Admin can edit, and the versions of the forms in code
// (docs/03 §4).
import { CONTENT_HISTORY_SUBJECTS, FIELD_SET_KEYS, OVERRIDE_TARGETS } from "@travelkind/core";
import { sql } from "drizzle-orm";
import {
  check,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { changeable, createdAt, holdsOneOf, id, moment } from "./columns";
import { user } from "./identity";

// Empty for the wording a release step adds.
const updatedBy = () => uuid("updated_by").references(() => user.id);

export const contentBlock = pgTable("content_block", {
  ...changeable(),
  key: text("key").notNull().unique(),
  body: text("body").notNull(),
  updatedBy: updatedBy(),
});

export const contentOverride = pgTable(
  "content_override",
  {
    ...changeable(),
    fieldSetKey: text("field_set_key", { enum: FIELD_SET_KEYS }).notNull(),
    target: text("target", { enum: OVERRIDE_TARGETS }).notNull(),
    targetKey: text("target_key").notNull(),
    // Each one left empty keeps the default.
    label: text("label"),
    prompt: text("prompt"),
    guidance: text("guidance"),
    updatedBy: updatedBy(),
  },
  (table) => [
    unique("content_override_target_once").on(table.fieldSetKey, table.target, table.targetKey),
    check("content_override_field_set_known", holdsOneOf(table.fieldSetKey, FIELD_SET_KEYS)),
    check("content_override_target_known", holdsOneOf(table.target, OVERRIDE_TARGETS)),
  ],
);

// Every change of the wording, as the record then stood. Rows are only ever
// added: triggers in a migration refuse statements that change or remove them.
export const contentHistory = pgTable(
  "content_history",
  {
    id: id(),
    subjectType: text("subject_type", { enum: CONTENT_HISTORY_SUBJECTS }).notNull(),
    subjectId: uuid("subject_id").notNull(),
    version: integer("version").notNull(),
    content: jsonb("content").notNull(),
    // Empty for a default.
    changedBy: uuid("changed_by").references(() => user.id),
    changedAt: moment("changed_at").notNull().defaultNow(),
  },
  (table) => [
    unique("content_history_version_once").on(table.subjectType, table.subjectId, table.version),
    check("content_history_subject_known", holdsOneOf(table.subjectType, CONTENT_HISTORY_SUBJECTS)),
  ],
);

// A published version of a form. A record keeps the version it was answered
// against, so versions are added and never replaced.
export const fieldSet = pgTable(
  "field_set",
  {
    key: text("key", { enum: FIELD_SET_KEYS }).notNull(),
    version: integer("version").notNull(),
    definition: jsonb("definition").notNull(),
    createdAt: createdAt(),
  },
  (table) => [
    primaryKey({ columns: [table.key, table.version] }),
    check("field_set_key_known", holdsOneOf(table.key, FIELD_SET_KEYS)),
    check("field_set_version_positive", sql`${table.version} > 0`),
  ],
);
