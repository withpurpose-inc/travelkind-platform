// What the database itself refuses of the terms (docs/03 §4).
import { TAXONOMY_KINDS } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { taxonomyTerm } from "../../../src/schema/taxonomy";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();

const row = (changes: Partial<typeof taxonomyTerm.$inferInsert> = {}) => ({
  kind: TAXONOMY_KINDS[0],
  key: "health",
  label: "Health",
  ...changes,
});
const add = (changes: Partial<typeof taxonomyTerm.$inferInsert> = {}) =>
  database.write((session) => session.insert(taxonomyTerm).values(row(changes)).returning());
const refused = (changes: Partial<typeof taxonomyTerm.$inferInsert>) =>
  database.refusal((session) => session.insert(taxonomyTerm).values(row(changes)));

describe("a term", () => {
  it("is offered, at the first version, until it is retired", async () => {
    const [made] = await add();
    expect(made).toMatchObject({ retired: false, version: 1 });
  });

  it.each(["", "   "])("must have words: %j is refused", async (label) => {
    await expect(refused({ label })).resolves.toBe("taxonomy_term_label_not_blank");
  });

  it("is of a kind that is known", async () => {
    await expect(
      query(
        database.url(),
        "INSERT INTO taxonomy_term (kind, key, label) VALUES ('colour', 'red', 'Red')",
      ),
    ).rejects.toThrow(/taxonomy_term_kind_known/);
  });

  it("has a key of its own in its kind", async () => {
    await add();
    await expect(refused({ label: "Other words" })).resolves.toBe("taxonomy_term_key_once");
    await expect(add({ key: "water", label: "Water" })).resolves.toHaveLength(1);
  });
});

describe("the terms", () => {
  it("may be changed, as a rename and a retirement are", async () => {
    await add();
    await query(database.url(), "UPDATE taxonomy_term SET label = 'Renamed', retired = true");
    await expect(
      query(database.url(), "SELECT label, retired FROM taxonomy_term"),
    ).resolves.toEqual([{ label: "Renamed", retired: true }]);
  });

  it("are never removed: they are retired", async () => {
    await add();
    for (const statement of ["DELETE FROM taxonomy_term", "TRUNCATE taxonomy_term"]) {
      await expect(query(database.url(), statement)).rejects.toThrow(
        "rows of taxonomy_term are never changed or removed",
      );
    }
    await expect(query(database.url(), "SELECT 1 FROM taxonomy_term")).resolves.toHaveLength(1);
  });
});
