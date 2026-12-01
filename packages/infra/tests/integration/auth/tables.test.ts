// The adapter's tables (docs/02, ADR-03): the library keeps everything in the
// app's auth_ tables, and they hold what the installed version describes. db's
// own tests check the migrated database against the same definitions.
import { getTableColumns, getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createBetterAuth } from "../../../src/adapters/auth/better-auth/instance";
import { libraryTables, tablesByName } from "../../../src/adapters/auth/better-auth/tables";
import { newAccount, signedIn } from "../../contracts/auth-provider/subject";
import { createAuthFixture } from "./fixture";

const fixture = await createAuthFixture();
const library = createBetterAuth(fixture.settings);

const COLUMN_TYPES: Readonly<Record<string, string>> = {
  string: "text",
  boolean: "boolean",
  number: "integer",
  date: "timestamp with time zone",
};

type Described = Readonly<{
  type: string;
  required: boolean;
  unique: boolean;
  indexed: boolean;
  references: string | undefined;
}>;

// What the library says each table holds, by table and property name.
function described() {
  const tables = libraryTables(library.options);
  return Object.fromEntries(
    Object.values(tables).map(({ modelName, fields }) => {
      const columns = Object.entries(fields).map(([key, field]) => {
        const target = field.references && tables[field.references.model];
        const column: Described = {
          type: COLUMN_TYPES[String(field.type)] ?? String(field.type),
          required: field.required !== false,
          unique: field.unique === true,
          indexed: field.index === true,
          references: target?.modelName,
        };
        return [field.fieldName ?? key, column] as const;
      });
      return [modelName, Object.fromEntries(columns)];
    }),
  );
}

// The same, read from the app's definitions. The id is left out: the library
// takes it for granted.
function defined() {
  return Object.fromEntries(
    Object.entries(tablesByName()).map(([name, table]) => {
      const { indexes, foreignKeys } = getTableConfig(table);
      const indexed = indexes.flatMap(({ config }) =>
        config.columns.map((column) => ("name" in column ? column.name : "?")),
      );
      const columns = Object.entries(getTableColumns(table))
        .filter(([key]) => key !== "id")
        .map(([key, column]) => {
          const reference = foreignKeys.find(
            (each) => each.reference().columns[0].name === column.name,
          );
          const found: Described = {
            type: column.getSQLType(),
            required: column.notNull,
            unique: column.isUnique,
            indexed: indexed.includes(column.name),
            references: reference && getTableName(reference.reference().foreignTable),
          };
          return [key, found] as const;
        });
      return [name, Object.fromEntries(columns)];
    }),
  );
}

describe("the auth tables", () => {
  it("hold what the installed library describes", () => {
    expect(defined()).toEqual(described());
  });

  it("are the ones the library was told to use, each named auth_", () => {
    const used = Object.keys(described()).sort();
    expect(used).toEqual(Object.keys(tablesByName()).sort());
    for (const name of used) expect(name).toMatch(/^auth_/);
  });

  it("take everything a sign-in saves, leaving the app's own people alone", async () => {
    const { email } = await newAccount(fixture.subject);
    await signedIn(fixture.subject, email);
    const count = async (table: string) => {
      const [row] = await query<{ count: number }>(
        fixture.url,
        `SELECT count(*)::int AS count FROM "${table}"`,
      );
      return row.count;
    };
    expect(await count("auth_session")).toBe(1);
    expect(await count("auth_user")).toBe(1);
    expect(await count("user")).toBe(0);
    expect(await count("auth_identity")).toBe(0);
  });
});
