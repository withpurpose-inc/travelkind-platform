// The editable wording and the history of its changes in PostgreSQL.
import { StaleWriteError, type ContentBlock } from "@travelkind/core";
import { asc } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createContentRepository } from "../../../src/repositories/content";
import { contentBlock, contentHistory } from "../../../src/schema/content";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const content = createContentRepository();

const BLOCK = { key: "email.test.subject", body: "[Subject to supply]" };

const addDefault = (block = BLOCK) => database.run((context) => content.addDefault(context, block));
const find = (key = BLOCK.key) => database.run((context) => content.find(context, key));
const change = (read: ContentBlock, body: string, changedBy: string) =>
  database.run((context) => content.change(context, read, body, changedBy));

async function added() {
  await addDefault();
  const found = await find();
  if (!found) throw new Error("not found");
  return found;
}

const blocks = () => database.write((session) => session.select().from(contentBlock));
const history = () =>
  database.write((session) =>
    session.select().from(contentHistory).orderBy(asc(contentHistory.version)),
  );

describe("the wording a block starts with", () => {
  it("is saved at a first version, by nobody, and kept in the history", async () => {
    await expect(addDefault()).resolves.toBe(true);
    const block = await find();
    expect(block).toEqual({ id: expect.any(String), version: 1, ...BLOCK });
    expect(await blocks()).toMatchObject([{ updatedBy: null }]);
    expect(await history()).toMatchObject([
      {
        subjectType: "content_block",
        subjectId: block?.id,
        version: 1,
        content: BLOCK,
        changedBy: null,
      },
    ]);
  });

  it("never replaces what the block holds", async () => {
    const { id: userId } = await database.addUser();
    await change(await added(), "Words someone wrote.", userId);
    await expect(addDefault()).resolves.toBe(false);
    await expect(find()).resolves.toMatchObject({ body: "Words someone wrote.", version: 2 });
    expect(await history()).toHaveLength(2);
  });

  it("is saved once by two releases at the same time", async () => {
    const saved = await Promise.all([addDefault(), addDefault()]);
    expect(saved.sort()).toEqual([false, true]);
    expect(await blocks()).toHaveLength(1);
    expect(await history()).toHaveLength(1);
  });
});

describe("finding a block", () => {
  it("gives the one with the key, or nothing", async () => {
    await addDefault();
    await addDefault({ key: "email.other.subject", body: "Another." });
    await expect(find("email.other.subject")).resolves.toMatchObject({ body: "Another." });
    await expect(find("email.missing.subject")).resolves.toBeUndefined();
  });
});

describe("changing a block", () => {
  it("saves the words and who wrote them, and keeps both versions", async () => {
    const { id: userId } = await database.addUser();
    const read = await added();
    const changed = await change(read, "New words.", userId);
    expect(changed).toEqual({ ...read, version: 2, body: "New words." });
    await expect(find()).resolves.toEqual(changed);
    expect(await blocks()).toMatchObject([{ updatedBy: userId }]);
    expect(await history()).toMatchObject([
      { version: 1, content: BLOCK, changedBy: null },
      { version: 2, content: { key: BLOCK.key, body: "New words." }, changedBy: userId },
    ]);
  });

  it("is refused when the block changed after it was read", async () => {
    const { id: userId } = await database.addUser();
    const read = await added();
    await change(read, "First.", userId);
    await expect(change(read, "Second.", userId)).rejects.toBeInstanceOf(StaleWriteError);
    await expect(find()).resolves.toMatchObject({ body: "First.", version: 2 });
    expect(await history()).toHaveLength(2);
  });

  it("changes nothing when who wrote it is not a user", async () => {
    const read = await added();
    const nobody = "00000000-0000-4000-8000-000000000001";
    await expect(change(read, "New words.", nobody)).rejects.toMatchObject({
      cause: { constraint: "content_block_updated_by_user_id_fk" },
    });
    await expect(find()).resolves.toEqual(read);
    expect(await history()).toHaveLength(1);
  });
});
