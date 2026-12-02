// The overrides of the forms' wording and the history of their changes in PostgreSQL.
import { StaleWriteError, type WordingTarget, type WordingValues } from "@travelkind/core";
import { asc } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createWordingRepository } from "../../../src/repositories/wording";
import { contentHistory, contentOverride } from "../../../src/schema/content";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const wording = createWordingRepository();

const SECTION: WordingTarget = {
  formKey: "organisation_details",
  target: "section",
  targetKey: "about",
};
const FIELD: WordingTarget = { ...SECTION, target: "field", targetKey: "name" };

const add = (target = FIELD, values: WordingValues = { label: "Our name" }, changedBy?: string) =>
  database.run((context) => wording.add(context, target, values, changedBy));
const find = (target = FIELD) => database.run((context) => wording.find(context, target));
const list = () => database.run((context) => wording.list(context, "organisation_details"));
const history = () =>
  database.write((session) =>
    session.select().from(contentHistory).orderBy(asc(contentHistory.version)),
  );

describe("adding an override", () => {
  it("saves it at a first version, with the pieces given and the others empty, and keeps it", async () => {
    const { id: userId } = await database.addUser();
    const added = await add(FIELD, { label: "Our name", guidance: "Help" }, userId);
    expect(added).toEqual({
      id: expect.any(String),
      version: 1,
      ...FIELD,
      label: "Our name",
      prompt: undefined,
      guidance: "Help",
    });
    await expect(find()).resolves.toEqual(added);
    expect(await database.write((s) => s.select().from(contentOverride))).toMatchObject([
      { fieldSetKey: "organisation_details", prompt: null, updatedBy: userId },
    ]);
    expect(await history()).toMatchObject([
      {
        subjectType: "content_override",
        subjectId: added?.id,
        version: 1,
        content: { target: "field", targetKey: "name", label: "Our name", prompt: null },
        changedBy: userId,
      },
    ]);
  });

  it("is by nobody where no person wrote it", async () => {
    await add();
    expect(await history()).toMatchObject([{ changedBy: null }]);
  });

  it("adds nothing where the target has one, and says so", async () => {
    await add();
    await expect(add(FIELD, { label: "Another" })).resolves.toBeUndefined();
    await expect(find()).resolves.toMatchObject({ label: "Our name", version: 1 });
    expect(await history()).toHaveLength(1);
  });

  it("is once, whether a section and a field share a key, or not", async () => {
    await add(SECTION, { label: "Section" });
    await add({ ...FIELD, targetKey: SECTION.targetKey }, { label: "Field" });
    expect((await list()).map(({ target, label }) => [target, label])).toEqual(
      expect.arrayContaining([
        ["section", "Section"],
        ["field", "Field"],
      ]),
    );
  });

  it("is saved once by two requests at the same time", async () => {
    const saved = await Promise.all([add(), add()]);
    expect(saved.filter(Boolean)).toHaveLength(1);
    expect(await list()).toHaveLength(1);
  });
});

describe("finding overrides", () => {
  it("lists those of the form asked for, and not of another", async () => {
    await add();
    await database.write((session) =>
      session.insert(contentOverride).values({
        fieldSetKey: "placement",
        target: "field",
        targetKey: "elsewhere",
        label: "Other form",
      }),
    );
    expect((await list()).map(({ targetKey }) => targetKey)).toEqual(["name"]);
  });

  it("finds one by what it is for, and nothing for what has none", async () => {
    await add();
    await expect(find({ ...FIELD, targetKey: "other" })).resolves.toBeUndefined();
    await expect(find({ ...FIELD, target: "section" })).resolves.toBeUndefined();
  });

  it("lists every one of the form", async () => {
    await add(FIELD);
    await add(SECTION, { label: "Section" });
    expect((await list()).map(({ targetKey }) => targetKey).sort()).toEqual(["about", "name"]);
  });
});

describe("changing an override", () => {
  it("saves the pieces given, empties the others, raises the version, and keeps each", async () => {
    const { id: userId } = await database.addUser();
    const read = await add(FIELD, { label: "One", prompt: "Two", guidance: "Three" });
    const changed = await database.run((c) => wording.change(c, read!, { label: "Four" }, userId));
    expect(changed).toMatchObject({ version: 2, label: "Four" });
    expect(changed.prompt).toBeUndefined();
    expect(changed.guidance).toBeUndefined();
    expect(await history()).toMatchObject([
      { version: 1, content: { prompt: "Two" } },
      { version: 2, content: { label: "Four", prompt: null, guidance: null }, changedBy: userId },
    ]);
  });

  it("empties every piece when none is given", async () => {
    const read = await add(FIELD, { label: "One", prompt: "Two", guidance: "Three" });
    const { id: userId } = await database.addUser();
    const changed = await database.run((c) => wording.change(c, read!, {}, userId));
    expect([changed.label, changed.prompt, changed.guidance]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("is refused as a stale write where the override changed after it was read", async () => {
    const { id: userId } = await database.addUser();
    const read = await add();
    await database.run((c) => wording.change(c, read!, { label: "First" }, userId));
    await expect(
      database.run((c) => wording.change(c, read!, { label: "Second" }, userId)),
    ).rejects.toBeInstanceOf(StaleWriteError);
    await expect(find()).resolves.toMatchObject({ label: "First", version: 2 });
    expect(await history()).toHaveLength(2);
  });
});
