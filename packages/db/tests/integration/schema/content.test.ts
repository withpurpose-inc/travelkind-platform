// What the database itself guarantees about editable content.
import { FIELD_SET_KEYS, OVERRIDE_TARGETS } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { contentBlock, contentOverride, fieldSet } from "../../../src/schema/content";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();

const OVERRIDE = { fieldSetKey: "placement", target: "field", targetKey: "title" } as const;
const override = (values: Partial<typeof contentOverride.$inferInsert> = {}) =>
  database.refusal((session) => session.insert(contentOverride).values({ ...OVERRIDE, ...values }));
const form = (key: (typeof FIELD_SET_KEYS)[number], version: number) =>
  database.refusal((s) => s.insert(fieldSet).values({ key, version, definition: { fields: [] } }));

describe("content_block", () => {
  it("has a key no other block has", async () => {
    const add = (key: string) =>
      database.refusal((s) => s.insert(contentBlock).values({ key, body: "[placeholder]" }));
    await expect(add("home.lead")).resolves.toBe("accepted");
    await expect(add("home.other")).resolves.toBe("accepted");
    await expect(add("home.lead")).resolves.toBe("content_block_key_unique");
  });

  it("can only name an editor who exists", async () => {
    await expect(
      database.refusal((session) =>
        session.insert(contentBlock).values({
          key: "home.editor",
          body: "[placeholder]",
          updatedBy: "00000000-0000-0000-0000-000000000000",
        }),
      ),
    ).resolves.toBe("content_block_updated_by_user_id_fk");
  });
});

describe("content_override", () => {
  it("accepts every form and target core lists", async () => {
    for (const fieldSetKey of FIELD_SET_KEYS) {
      for (const target of OVERRIDE_TARGETS) {
        await expect(override({ fieldSetKey, target })).resolves.toBe("accepted");
      }
    }
  });

  it("can only name an editor who exists", async () => {
    await expect(override({ updatedBy: "00000000-0000-0000-0000-000000000000" })).resolves.toBe(
      "content_override_updated_by_user_id_fk",
    );
  });

  it("overrides one target once", async () => {
    await expect(override()).resolves.toBe("accepted");
    await expect(override({ targetKey: "summary" })).resolves.toBe("accepted");
    await expect(override()).resolves.toBe("content_override_target_once");
  });

  it.each([
    ["field_set_key", "content_override_field_set_known"],
    ["target", "content_override_target_known"],
  ])("refuses a %s core does not list", async (column, constraint) => {
    await override();
    await expect(
      database.refusal((session) =>
        session.execute(sql`UPDATE content_override SET ${sql.identifier(column)} = 'other'`),
      ),
    ).resolves.toBe(constraint);
  });
});

describe("field_set", () => {
  it("keeps each version of each form once", async () => {
    for (const key of FIELD_SET_KEYS) await expect(form(key, 1)).resolves.toBe("accepted");
    await expect(form("placement", 2)).resolves.toBe("accepted");
    await expect(form("placement", 1)).resolves.toBe("field_set_key_version_pk");
  });

  it.each([0, -1])("refuses version %i", async (version) => {
    await expect(form("placement", version)).resolves.toBe("field_set_version_positive");
  });

  it("refuses a form core does not list", async () => {
    await expect(
      database.refusal((session) =>
        session.execute(
          sql`INSERT INTO field_set (key, version, definition) VALUES ('other', 1, '{}')`,
        ),
      ),
    ).resolves.toBe("field_set_key_known");
  });
});
