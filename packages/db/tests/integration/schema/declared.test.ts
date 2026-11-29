// The migrated database holds exactly what the table definitions declare.
// `pnpm db:check` compares the definitions with the generator's own notes, so
// only this notices a migration whose SQL says something else.
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import * as audit from "../../../src/schema/audit";
import * as content from "../../../src/schema/content";
import * as identity from "../../../src/schema/identity";
import * as notifications from "../../../src/schema/notification";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();

// PostgreSQL's own names for the column types it knows by another.
const CATALOGUE_TYPES: Readonly<Record<string, string>> = {
  integer: "int4",
  "timestamp with time zone": "timestamptz",
};

const TABLES = [audit, content, identity, notifications]
  .flatMap((module) => Object.values(module))
  .filter((value) => is(value, PgTable))
  .map((table) => getTableConfig(table))
  .sort((one, two) => one.name.localeCompare(two.name));

const names = async (sql: string) => {
  const rows = await query<{ name: string }>(database.url(), sql);
  return rows.map(({ name }) => name).sort();
};

describe("the migrated database", () => {
  it("has the declared tables and no others", async () => {
    const found = await names(
      "SELECT tablename AS name FROM pg_tables WHERE schemaname = 'public'",
    );
    expect(found).toEqual(TABLES.map(({ name }) => name).sort());
  });

  it.each(TABLES)("gives $name the declared columns", async (table) => {
    const found = await names(
      `SELECT concat_ws(' ', column_name, udt_name, is_nullable,
              CASE WHEN column_default IS NULL THEN 'no-default' ELSE 'default' END) AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = '${table.name}'`,
    );
    const declared = table.columns.map((column) => {
      const type = column.getSQLType();
      return [
        column.name,
        CATALOGUE_TYPES[type] ?? type,
        column.notNull ? "NO" : "YES",
        column.hasDefault ? "default" : "no-default",
      ].join(" ");
    });
    expect(found).toEqual(declared.sort());
  });

  it.each(TABLES)("holds $name to the declared constraints", async (table) => {
    const found = await names(
      `SELECT conname AS name FROM pg_constraint
       WHERE conrelid = 'public."${table.name}"'::regclass AND contype IN ('p', 'u', 'c', 'f')`,
    );
    // A primary key on a single column takes PostgreSQL's own name for it.
    const single = table.columns.some((column) => column.primary) ? [`${table.name}_pkey`] : [];
    const declared = [
      ...single,
      ...table.primaryKeys.map((key) => key.getName()),
      ...table.checks.map((check) => check.name),
      ...table.foreignKeys.map((key) => key.getName()),
      ...table.uniqueConstraints.map((constraint) => constraint.getName() ?? ""),
      ...table.columns.flatMap((column) => (column.isUnique ? [column.uniqueName ?? ""] : [])),
    ];
    expect(found).toEqual(declared.sort());
  });

  it.each(TABLES)("indexes $name as declared", async (table) => {
    // Without those PostgreSQL makes for the keys and unique constraints.
    const found = await names(
      `SELECT i.indexname AS name FROM pg_indexes i
       WHERE i.schemaname = 'public' AND i.tablename = '${table.name}'
         AND NOT EXISTS (SELECT 1 FROM pg_constraint c WHERE c.conname = i.indexname)`,
    );
    expect(found).toEqual(table.indexes.map((index) => index.config.name ?? "").sort());
  });
});
