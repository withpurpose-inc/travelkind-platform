// The Host conditions as the database keeps them.
import { describe, expect, it } from "vitest";
import { createConditionsRepository } from "../../../src/repositories/conditions";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const conditions = createConditionsRepository();

const add = (label: string, isCurrent: boolean, body = `Words of ${label}.`) =>
  database.run((context) => conditions.add(context, { label, body, isCurrent }));
const current = () => database.run((context) => conditions.current(context));
const list = () => database.run((context) => conditions.list(context));
const choose = (id: string) => database.run((context) => conditions.makeCurrent(context, id));
const UNKNOWN = "00000000-0000-4000-8000-000000000001";

describe("a version of the conditions", () => {
  it("is saved with its words, and given back as saved", async () => {
    const made = await add("2030 v1", false, "Line one.\n\nLine two <b>escaped</b>.");
    expect(made).toMatchObject({
      label: "2030 v1",
      body: "Line one.\n\nLine two <b>escaped</b>.",
      isCurrent: false,
      version: 1,
    });
    expect(made.publishedAt).toBeInstanceOf(Date);
    await expect(current()).resolves.toBeUndefined();
  });

  it("takes the place of the current one when it is made current", async () => {
    const first = await add("one", true);
    const second = await add("two", true);
    await expect(current()).resolves.toMatchObject({ id: second.id });
    const all = await list();
    expect(all.map(({ id, isCurrent }) => [id, isCurrent])).toEqual([
      [second.id, true],
      [first.id, false],
    ]);
  });

  it("is chosen as the current one, and the one that was no longer is", async () => {
    const first = await add("one", true);
    const second = await add("two", false);
    await expect(choose(second.id)).resolves.toBe(true);
    await expect(current()).resolves.toMatchObject({ id: second.id });
    expect((await list()).filter(({ isCurrent }) => isCurrent)).toHaveLength(1);
    await expect(choose(first.id)).resolves.toBe(true);
    await expect(current()).resolves.toMatchObject({ id: first.id });
  });

  it.each([UNKNOWN, "", "not an id", "1; DROP TABLE conditions_version"])(
    "is not chosen for %j, and the current one stays",
    async (id) => {
      const first = await add("one", true);
      await expect(choose(id)).resolves.toBe(false);
      await expect(current()).resolves.toMatchObject({ id: first.id });
    },
  );
});
