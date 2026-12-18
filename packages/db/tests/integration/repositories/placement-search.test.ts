// What a visitor finds among the live placements, as the database answers it
// (docs/03 §2).
import type { PlacementCriteria, PlacementListing } from "@travelkind/core";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createPlacementRepository } from "../../../src/repositories/placement";
import { placement } from "../../../src/schema/placement";
import { addPublishedPlacement } from "../schema/application-rows";
import { migratedDatabase } from "../schema/migrated";

// Long enough for an approval that nothing holds back to be done.
const WAIT = 500;

const database = migratedDatabase();
const placements = createPlacementRepository();

const listing = (changes: Partial<PlacementListing> = {}): PlacementListing => ({
  text: "Records and training for a clinic",
  expertise: [],
  ...changes,
});

// A live placement found by this listing.
async function listed(changes?: Partial<PlacementListing>) {
  const made = await database.write((session) => addPublishedPlacement(session));
  await database.run((context) =>
    placements.setListing(context, made.placement.id, listing(changes)),
  );
  return made.placement.id;
}

const found = async (criteria: Partial<PlacementCriteria>) =>
  database.run(async (context) => {
    const asked = { page: 1, ...criteria };
    const items = await placements.searchPublished(context, asked, { limit: 20, offset: 0 });
    const total = await placements.countPublished(context, asked);
    return { ids: items.map(({ placement: one }) => one.id), total };
  });

describe("searching by keyword", () => {
  it("finds a word as it stems, whatever the capitals", async () => {
    const id = await listed({ text: "Digital Records and team training" });
    await listed({ text: "Gardening" });
    expect((await found({ q: "record" })).ids).toEqual([id]);
    expect((await found({ q: "RECORDS" })).ids).toEqual([id]);
    expect((await found({ q: "train" })).ids).toEqual([id]);
  });

  it("ignores a keyword of words the search ignores, rather than finding nothing", async () => {
    const id = await listed({ text: "Records training" });
    expect((await found({ q: "the" })).ids).toEqual([id]);
    expect((await found({ q: "- !" })).ids).toEqual([id]);
    // One that means something still narrows, as before.
    await expect(found({ q: "zebra" })).resolves.toEqual({ ids: [], total: 0 });
    await expect(found({ q: "the zebra" })).resolves.toEqual({ ids: [], total: 0 });
  });

  it("finds nothing for a word that is not there, nor for words that only are apart", async () => {
    await listed({ text: "Records training" });
    await expect(found({ q: "zebra" })).resolves.toEqual({ ids: [], total: 0 });
    await expect(found({ q: "records zebra" })).resolves.toEqual({ ids: [], total: 0 });
  });

  it.each([
    ["an operator"],
    ["records & | ! ( ) <-> :*"],
    ["'; DROP TABLE placement; --"],
    ['"unbalanced quote'],
    ["\\"],
    ["%_"],
    ["!!!"],
    ["a".repeat(100)],
  ])("is no error for %s", async (q) => {
    await listed({ text: "Records" });
    await expect(found({ q })).resolves.toMatchObject({ total: expect.any(Number) });
    // And the table is still there.
    await expect(found({})).resolves.toMatchObject({ total: 1 });
  });

  it("puts what fits the words better first", async () => {
    // The better fit is the older, so that only the ranking can put it first.
    const strong = await listed({ text: "records records records" });
    const weak = await listed({ text: "A clinic with records, and much else besides." });
    expect((await found({ q: "records" })).ids).toEqual([strong, weak]);
  });

  it("puts the newest first among those that fit alike", async () => {
    const older = await listed({ text: "records" });
    const newer = await listed({ text: "records" });
    expect((await found({ q: "records" })).ids).toEqual([newer, older]);
  });
});

describe("filtering", () => {
  it("narrows by mode and by expertise, each exact", async () => {
    const remote = await listed({ mode: "remote", expertise: ["health", "water"] });
    const inPerson = await listed({ mode: "in_person", expertise: ["water"] });
    expect((await found({ mode: "remote" })).ids).toEqual([remote]);
    expect((await found({ expertise: "water" })).ids.sort()).toEqual([remote, inPerson].sort());
    expect((await found({ expertise: "wate" })).ids).toEqual([]);
    expect((await found({ mode: "remote", expertise: "health" })).ids).toEqual([remote]);
    expect((await found({ mode: "in_person", expertise: "health" })).ids).toEqual([]);
  });

  it("finds a place within the words, whatever the capitals, and reads no pattern in them", async () => {
    const nairobi = await listed({ location: "Nairobi, Kenya" });
    await listed({ location: "Accra, Ghana" });
    await listed({});
    expect((await found({ location: "NAIROBI" })).ids).toEqual([nairobi]);
    expect((await found({ location: "kenya" })).ids).toEqual([nairobi]);
    expect((await found({ location: "%" })).ids).toEqual([]);
    expect((await found({ location: "_" })).ids).toEqual([]);
    expect((await found({ location: "N.irobi" })).ids).toEqual([]);
  });
});

// One placement that is live and one that is taken down, both with a listing.
async function liveAndTakenDown() {
  const live = await listed();
  const down = await listed();
  await database.write((session) =>
    session.update(placement).set({ status: "archived" }).where(eq(placement.id, down)),
  );
  return { live, down };
}

describe("what is searched", () => {
  it("is only what is live, and has a listing", async () => {
    const { live } = await liveAndTakenDown();
    // Published, but no listing was ever made for it.
    await database.write((session) => addPublishedPlacement(session));
    await expect(found({})).resolves.toEqual({ ids: [live], total: 1 });
  });

  it("is a live placement being revised, which the public still reads", async () => {
    const id = await listed();
    await database.write((session) =>
      session.update(placement).set({ status: "draft" }).where(eq(placement.id, id)),
    );
    expect((await found({})).ids).toEqual([id]);
  });
});

describe("a window of the matches", () => {
  it("counts every match, and gives the window asked for, the newest first", async () => {
    const ids: string[] = [];
    for (let at = 0; at < 5; at += 1) ids.push(await listed());
    const window = await database.run((context) =>
      placements.searchPublished(context, { page: 1 }, { limit: 2, offset: 2 }),
    );
    expect(window.map(({ placement: one }) => one.id)).toEqual([ids[2], ids[1]]);
    await expect(found({})).resolves.toMatchObject({ total: 5 });
    const past = await database.run((context) =>
      placements.searchPublished(context, { page: 1 }, { limit: 2, offset: 50 }),
    );
    expect(past).toEqual([]);
  });
});

describe("keeping a listing", () => {
  it("is replaced as a whole, and not twice", async () => {
    const id = await listed({ text: "old words", mode: "remote", expertise: ["health"] });
    await database.run((context) =>
      placements.setListing(context, id, listing({ text: "new words", expertise: [] })),
    );
    expect((await found({ q: "old" })).ids).toEqual([]);
    expect((await found({ q: "new" })).ids).toEqual([id]);
    expect((await found({ mode: "remote" })).ids).toEqual([]);
    expect((await found({ expertise: "health" })).ids).toEqual([]);
  });

  it("is written with the change that publishes, or not at all when that is refused", async () => {
    const made = await database.write((session) => addPublishedPlacement(session));
    const read = await database.run((context) =>
      placements.find(context, { kind: "admin" }, made.placement.id),
    );
    await database.run((context) =>
      placements.update(context, read!, { listing: listing({ text: "published words" }) }),
    );
    expect((await found({ q: "published" })).ids).toEqual([made.placement.id]);
    // The same read is stale now: the change fails and writes no listing.
    await expect(
      database.run((context) =>
        placements.update(context, read!, { listing: listing({ text: "stale words" }) }),
      ),
    ).rejects.toThrow();
    expect((await found({ q: "stale" })).ids).toEqual([]);
  });

  it("lists every live placement, and none that is taken down", async () => {
    const { live } = await liveAndTakenDown();
    const all = await database.run((context) => placements.listLive(context));
    expect(all.map(({ placement: one }) => one.id)).toEqual([live]);
  });

  it("holds what it lists until the listings are made, so that a later approval is not undone", async () => {
    const id = await listed({ text: "first words" });
    const read = await database.run((context) => placements.find(context, { kind: "admin" }, id));
    let approval: Promise<unknown> = Promise.resolve();
    await database.run(async (context) => {
      await placements.listLive(context);
      // An approval arrives while the release is making the listings again.
      approval = database.run((other) =>
        placements.update(other, read!, { listing: listing({ text: "approved words" }) }),
      );
      await Promise.race([approval, new Promise((resolve) => setTimeout(resolve, WAIT))]);
      await placements.setListing(context, id, listing({ text: "first words" }));
    });
    await approval;
    expect((await found({ q: "approved" })).ids).toEqual([id]);
  });
});
