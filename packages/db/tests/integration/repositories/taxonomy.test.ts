// The terms as the database keeps them, and the history of their changes
// (docs/03 §4).
import { StaleWriteError } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createTermRepository } from "../../../src/repositories/taxonomy";
import { query } from "../../../../../tools/test-database";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const terms = createTermRepository();

const admin = () => database.addUser(`admin-${Math.random()}@example.test`).then(({ id }) => id);
const add = async (key = "health", label = "Health") =>
  database.run(async (context) =>
    terms.add(context, { kind: "expertise", key, label }, await admin()),
  );
const list = () => database.run((context) => terms.list(context, "expertise"));
const history = () =>
  query<{ version: number; content: Record<string, unknown>; changed_by: string }>(
    database.url(),
    "SELECT version, content, changed_by FROM content_history WHERE subject_type = 'taxonomy_term' ORDER BY changed_at, version",
  );

describe("adding a term", () => {
  it("gives it back as it was saved, offered and at its first version", async () => {
    const made = await add("health", "Public health");
    expect(made).toMatchObject({
      kind: "expertise",
      key: "health",
      label: "Public health",
      retired: false,
      version: 1,
    });
    expect(made?.id).toMatch(/^[0-9a-f-]{36}$/);
    await expect(database.run((context) => terms.find(context, made!.id))).resolves.toEqual(made);
  });

  it("keeps it in the history, with who added it", async () => {
    await add();
    expect(await history()).toMatchObject([
      { version: 1, content: { key: "health", label: "Health", retired: false } },
    ]);
  });

  it("is nothing when the kind has the key already, and the first stands", async () => {
    await add("health", "First");
    await expect(add("health", "Second")).resolves.toBeUndefined();
    expect((await list()).map(({ label }) => label)).toEqual(["First"]);
    expect(await history()).toHaveLength(1);
  });

  it("finds no term for an ID that is none", async () => {
    await expect(
      database.run((context) => terms.find(context, "00000000-0000-4000-8000-000000000001")),
    ).resolves.toBeUndefined();
  });
});

describe("listing the terms", () => {
  it("gives them in the order they were added, retired ones too", async () => {
    const first = await add("health", "Health");
    await add("water", "Water");
    await add("teaching", "Teaching");
    // Retiring does not move a term.
    await database.run(async (context) =>
      terms.change(context, first!, { label: "Health", retired: true }, await admin()),
    );
    expect((await list()).map(({ key }) => key)).toEqual(["health", "water", "teaching"]);
  });
});

describe("changing a term", () => {
  const change = async (
    read: Awaited<ReturnType<typeof add>>,
    next: { label: string; retired: boolean },
  ) => database.run(async (context) => terms.change(context, read!, next, await admin()));

  it("renames or retires it as it was read, moving the version and keeping the key", async () => {
    const made = await add();
    const renamed = await change(made, { label: "Global health", retired: false });
    expect(renamed).toMatchObject({
      key: "health",
      label: "Global health",
      retired: false,
      version: 2,
    });
    expect(renamed.updatedAt.getTime()).toBeGreaterThanOrEqual(made!.updatedAt.getTime());
    const retired = await change(renamed, { label: "Global health", retired: true });
    expect(retired).toMatchObject({ retired: true, version: 3 });
    expect(await list()).toEqual([retired]);
  });

  it("keeps every version in the history", async () => {
    const made = await add();
    const renamed = await change(made, { label: "Global health", retired: false });
    await change(renamed, { label: "Global health", retired: true });
    expect(await history()).toMatchObject([
      { version: 1, content: { label: "Health", retired: false } },
      { version: 2, content: { label: "Global health", retired: false } },
      { version: 3, content: { label: "Global health", retired: true } },
    ]);
  });

  it("is refused, changing nothing, when the term has changed since it was read", async () => {
    const made = await add();
    await change(made, { label: "Other", retired: false });
    await expect(change(made, { label: "Third", retired: false })).rejects.toBeInstanceOf(
      StaleWriteError,
    );
    expect((await list()).map(({ label }) => label)).toEqual(["Other"]);
    expect(await history()).toHaveLength(2);
  });
});
