// A change based on an old reading is refused (docs/03).
import { StaleWriteError } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { user } from "../../../src/schema/identity";
import { updateVersioned } from "../../../src/versioned-update";
import { migratedDatabase } from "./migrated";

const database = migratedDatabase();

const rename = (id: string, readVersion: number, name: string) =>
  database.write((session) =>
    updateVersioned(session, user, { id, readVersion, values: { name } }),
  );

describe("a versioned update", () => {
  it("changes the row, moves the version on and notes the time", async () => {
    const added = await database.addUser();
    const changed = await rename(added.id, added.version, "First");
    expect(changed).toMatchObject({ id: added.id, name: "First", version: 2 });
    expect(changed.updatedAt.getTime()).toBeGreaterThan(added.updatedAt.getTime());
    expect(changed.createdAt).toEqual(added.createdAt);
    expect(await database.readUser(added.id)).toEqual(changed);
  });

  it("accepts the next change made from the new version", async () => {
    const added = await database.addUser();
    const first = await rename(added.id, added.version, "First");
    await expect(rename(added.id, first.version, "Second")).resolves.toMatchObject({ version: 3 });
  });

  it("refuses a change made from an old version, and keeps the row", async () => {
    const added = await database.addUser();
    await rename(added.id, added.version, "First");
    await expect(rename(added.id, added.version, "Stale")).rejects.toThrow(StaleWriteError);
    expect(await database.readUser(added.id)).toMatchObject({ name: "First", version: 2 });
  });

  it("lets only one of two changes made from the same reading through", async () => {
    const added = await database.addUser();
    const outcomes = await Promise.allSettled([
      rename(added.id, added.version, "One"),
      rename(added.id, added.version, "Two"),
    ]);
    expect(outcomes.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
    expect(await database.readUser(added.id)).toMatchObject({ version: 2 });
  });

  it("changes no other row", async () => {
    const one = await database.addUser("one@example.test");
    const two = await database.addUser("two@example.test");
    await rename(one.id, one.version, "Only one");
    expect(await database.readUser(two.id)).toEqual(two);
  });

  it("refuses a row that is gone", async () => {
    await expect(rename("00000000-0000-0000-0000-000000000000", 1, "Nobody")).rejects.toThrow(
      StaleWriteError,
    );
  });

  it("decides the version and the time itself, and leaves the row its identity", async () => {
    const added = await database.addUser();
    const forced = {
      id: "00000000-0000-0000-0000-000000000009",
      createdAt: new Date(0),
      updatedAt: new Date(0),
      version: 40,
    };
    const changed = await database.write((session) =>
      updateVersioned(session, user, {
        id: added.id,
        readVersion: added.version,
        // @ts-expect-error these columns are not the caller's to set
        values: forced,
      }),
    );
    expect(changed).toMatchObject({ id: added.id, createdAt: added.createdAt, version: 2 });
    expect(changed.updatedAt.getTime()).toBeGreaterThan(added.updatedAt.getTime());
  });
});
