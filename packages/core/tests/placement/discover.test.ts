// What a visitor finds among the published placements (docs/03 §2).
import { describe, expect, it } from "vitest";
import {
  PAGE_SIZE,
  criteriaOf,
  offeredIn,
  reindexListings,
  type PlacementCriteria,
} from "../../src";
import { ADMIN, FORM, HOST, placements } from "./memory";

type App = ReturnType<typeof placements>;

const none: PlacementCriteria = { page: 1 };

async function publish(app: App, entries: Record<string, string>) {
  const made = await app.develop.create(HOST);
  if (made.outcome !== "saved") throw new Error(made.outcome);
  const { id } = made.placement;
  await app.develop.save(HOST, app.shown(id), app.sent(entries));
  await app.develop.submit(HOST, app.shown(id));
  await app.review.approveAndPublish(ADMIN, app.shown(id), { message: "", note: "" });
  return id;
}

describe("searching the published placements", () => {
  it("lists only what is live: not a draft, a submission or a placement taken down", async () => {
    const app = placements();
    await publish(app, { title: "Live one" });
    const taken = await publish(app, { title: "Taken down" });
    await app.review.archive(ADMIN, app.shown(taken));
    const sentOnly = await app.develop.create(HOST);
    if (sentOnly.outcome === "saved") {
      await app.develop.save(
        HOST,
        app.shown(sentOnly.placement.id),
        app.sent({ title: "Waiting" }),
      );
      await app.develop.submit(HOST, app.shown(sentOnly.placement.id));
    }
    await app.develop.create(HOST);
    const found = await app.discover.search(none, FORM);
    expect(found.items.map(({ answers }) => answers.title)).toEqual(["Live one"]);
    expect(found).toMatchObject({ total: 1, page: 1, pages: 1 });
  });

  it("gives the address, the organisation's name and the public answers, and no other", async () => {
    const app = placements();
    await publish(app, { title: "Records", summary: "private words" });
    const [listed] = (await app.discover.search(none, FORM)).items;
    expect(listed).toMatchObject({ slug: "records-1", host: "Made-up Trust" });
    expect(listed.answers).toEqual({ title: "Records" });
    expect(JSON.stringify(listed)).not.toContain("private words");
  });

  it("finds by keyword, mode, location and expertise, each narrowing the others", async () => {
    const app = placements();
    app.terms.rows.set("00000000-0000-4000-8000-000000000001", {
      id: "00000000-0000-4000-8000-000000000001",
      version: 1,
      kind: "expertise",
      key: "health",
      label: "Health",
      retired: false,
      createdAt: new Date(0),
      updatedAt: new Date(0),
    });
    await publish(app, {
      title: "Records at the clinic",
      location: "Nairobi",
      delivery_mode: "remote",
      expertise: "health",
    });
    await publish(app, {
      title: "Records in the field",
      location: "Accra",
      delivery_mode: "in_person",
    });
    const offered = offeredIn(await withTerms(app));
    const search = async (raw: Parameters<typeof criteriaOf>[0]) =>
      (await app.discover.search(criteriaOf(raw, offered), FORM)).items.map(
        ({ answers }) => answers.title,
      );
    expect(await search({ q: "records" })).toEqual([
      "Records in the field",
      "Records at the clinic",
    ]);
    expect(await search({ q: "clinic" })).toEqual(["Records at the clinic"]);
    expect(await search({ mode: "in_person" })).toEqual(["Records in the field"]);
    expect(await search({ location: "nairo" })).toEqual(["Records at the clinic"]);
    expect(await search({ expertise: "health" })).toEqual(["Records at the clinic"]);
    expect(await search({ q: "records", mode: "in_person", location: "nairobi" })).toEqual([]);
  });

  it("pages by the page size, and a page past the last is the last", async () => {
    const app = placements();
    for (let at = 0; at < PAGE_SIZE + 1; at += 1) await publish(app, { title: `Placement ${at}` });
    const first = await app.discover.search(none, FORM);
    expect(first).toMatchObject({ page: 1, pages: 2, total: PAGE_SIZE + 1 });
    expect(first.items).toHaveLength(PAGE_SIZE);
    const second = await app.discover.search({ page: 2 }, FORM);
    expect(second.items).toHaveLength(1);
    const beyond = await app.discover.search({ page: 50 }, FORM);
    expect(beyond).toMatchObject({ page: 2, items: second.items });
  });

  it("is one empty page where nothing matches", async () => {
    const app = placements();
    await publish(app, { title: "Records" });
    await expect(app.discover.search({ q: "nothing", page: 4 }, FORM)).resolves.toEqual({
      items: [],
      page: 1,
      pages: 1,
      total: 0,
    });
  });
});

describe("making the listings again", () => {
  it("restores what a placement is found by, for every live placement", async () => {
    const app = placements();
    const id = await publish(app, { title: "Records" });
    app.listings.clear();
    await expect(app.discover.search(none, FORM)).resolves.toMatchObject({ total: 0 });
    const made = await app.transaction.run((context) =>
      reindexListings(app.repository, context, FORM),
    );
    expect(made).toBe(1);
    expect(app.listings.get(id)).toMatchObject({ text: "Records" });
    await expect(app.discover.search(none, FORM)).resolves.toMatchObject({ total: 1 });
  });
});

// The form as it is with the terms in it.
async function withTerms(app: App) {
  const { formWithTerms } = await import("../../src");
  return app.transaction.run((context) => formWithTerms(app.terms.terms, context, FORM));
}
