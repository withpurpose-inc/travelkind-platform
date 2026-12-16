// The migrated database holds exactly what the table definitions declare.
// `pnpm db:check` compares the definitions with the generator's own notes, so
// only this notices a migration whose SQL says something else.
// Checks are compared by name: the tests of each table try what they allow.
import { getTableName, is, SQL } from "drizzle-orm";
import { PgDialect, type PgColumn } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { migratedDatabase } from "./migrated";
import { TABLES } from "./tables";

const database = migratedDatabase();

// PostgreSQL's own names for the column types it knows by another.
const CATALOGUE_TYPES: Readonly<Record<string, string>> = {
  boolean: "bool",
  integer: "int4",
  "timestamp with time zone": "timestamptz",
};

// A list of a type is named for the type, with an underscore before it.
const catalogueType = (type: string): string =>
  type.endsWith("[]") ? `_${catalogueType(type.slice(0, -2))}` : (CATALOGUE_TYPES[type] ?? type);

// And its letters for what a foreign key does when its target changes.
const ACTIONS = {
  "no action": "a",
  restrict: "r",
  cascade: "c",
  "set null": "n",
  "set default": "d",
} as const;

// A column's default, written as PostgreSQL reports it.
const defaultOf = (column: PgColumn) => {
  const { default: value, hasDefault } = column;
  // An identity column has a sequence rather than a default.
  if (!hasDefault || column.generatedIdentity) return "no-default";
  if (is(value, SQL)) return new PgDialect().sqlToQuery(value).sql;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return `'${text}'::${column.getSQLType()}`;
};

const list = (columns: ReadonlyArray<{ name: string }>) =>
  columns.map((column) => column.name).join(",");

// The names of a constraint's columns, in its order.
const columnNames = (table: string, numbers: string) =>
  `(SELECT string_agg(a.attname, ',' ORDER BY k.place)
    FROM unnest(${numbers}) WITH ORDINALITY AS k(number, place)
    JOIN pg_attribute a ON a.attrelid = ${table} AND a.attnum = k.number)`;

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
              coalesce(column_default, 'no-default')) AS name
       FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = '${table.name}'`,
    );
    const declared = table.columns.map((column) => {
      const type = column.getSQLType();
      return [
        column.name,
        catalogueType(type),
        column.notNull ? "NO" : "YES",
        defaultOf(column),
      ].join(" ");
    });
    expect(found).toEqual(declared.sort());
  });

  it.each(TABLES)("holds $name to the declared constraints", async (table) => {
    const found = await names(
      `SELECT concat_ws(' ', c.conname,
         CASE WHEN c.contype <> 'c' THEN ${columnNames("c.conrelid", "c.conkey")} END,
         CASE WHEN c.contype = 'f' THEN concat_ws(' ', '->', other.relname,
           ${columnNames("c.confrelid", "c.confkey")}, c.confdeltype, c.confupdtype) END) AS name
       FROM pg_constraint c LEFT JOIN pg_class other ON other.oid = c.confrelid
       WHERE c.conrelid = 'public."${table.name}"'::regclass
         AND c.contype IN ('p', 'u', 'c', 'f')`,
    );
    const declared = [
      // A primary key on a single column takes PostgreSQL's own name for it.
      ...table.columns
        .filter((column) => column.primary)
        .map((column) => `${table.name}_pkey ${column.name}`),
      ...table.columns
        .filter((column) => column.isUnique)
        .map((column) => `${column.uniqueName} ${column.name}`),
      ...table.primaryKeys.map((key) => `${key.getName()} ${list(key.columns)}`),
      ...table.uniqueConstraints.map((key) => `${key.getName()} ${list(key.columns)}`),
      ...table.checks.map((check) => check.name),
      ...table.foreignKeys.map((key) => {
        const { columns, foreignTable, foreignColumns } = key.reference();
        const target = `${getTableName(foreignTable)} ${list(foreignColumns)}`;
        const actions = `${ACTIONS[key.onDelete ?? "no action"]} ${ACTIONS[key.onUpdate ?? "no action"]}`;
        return `${key.getName()} ${list(columns)} -> ${target} ${actions}`;
      }),
    ];
    expect(found).toEqual(declared.sort());
  });

  it.each(TABLES)("indexes $name as declared", async (table) => {
    // Without those PostgreSQL makes for the keys and unique constraints.
    const found = await names(
      `SELECT concat_ws(' ', i.relname, CASE WHEN x.indisunique THEN 'unique' END,
         (SELECT string_agg(pg_get_indexdef(x.indexrelid, place, true), ',' ORDER BY place)
          FROM generate_series(1, x.indnkeyatts) AS place)) AS name
       FROM pg_index x JOIN pg_class i ON i.oid = x.indexrelid
       WHERE x.indrelid = 'public."${table.name}"'::regclass
         AND NOT EXISTS (SELECT 1 FROM pg_constraint c
           WHERE c.conindid = x.indexrelid AND c.contype IN ('p', 'u'))`,
    );
    const declared = table.indexes.map(({ config }) => {
      const columns = config.columns.map((column) => ("name" in column ? column.name : "?"));
      return [config.name, config.unique ? "unique" : "", columns.join(",")]
        .filter(Boolean)
        .join(" ");
    });
    expect(found).toEqual(declared.sort());
  });
});
