// Admin's reads: every application that was sent, narrowed as asked, and each one
// whole (docs/04).
import { describe, expect, it } from "vitest";
import { overviewCriteriaOf, SENT_STATUSES, type OverviewCriteria } from "../../src";
import { ADMINS, NAMES, addressOf } from "./told";
import { ADMIN, applications, HOST, VOLUNTEER } from "./memory";

const ID = "0b0e6f0c-5d3a-4a64-9a39-000000000001";

// Two sent applications, to two placements of one organisation, and nothing else.
async function twoSent() {
  const app = applications();
  const first = await app.submittedOne();
  const second = await app.otherDraft();
  await app.apply.submit(VOLUNTEER, app.shown(second));
  const placementOf = (id: string) => app.saved.get(id)!.placementId;
  const listed = async (criteria?: OverviewCriteria) =>
    (await app.read.overview(ADMIN, 1, criteria))?.page.items.map(
      ({ application }) => application.id,
    );
  return { app, first, second, placementOf, listed };
}

describe("what the list can be narrowed by", () => {
  it("is every status an application can be sent in, and no draft", () => {
    expect(SENT_STATUSES).toContain("submitted");
    expect(SENT_STATUSES).not.toContain("draft");
  });

  it("keeps each filter that is one", () => {
    const asked = {
      status: "selected",
      organisationId: ID,
      placementId: ID,
      from: "2030-01-01",
      to: "2030-01-31",
    };
    expect(overviewCriteriaOf(asked)).toEqual(asked);
  });

  it("leaves out what is none", () => {
    const asked = {
      status: "draft",
      organisationId: "everyone",
      placementId: "",
      from: "2030-02-30",
      to: "yesterday",
    };
    expect(overviewCriteriaOf(asked)).toEqual({});
    expect(overviewCriteriaOf({})).toEqual({});
  });
});

describe("Admin's list", () => {
  it("gives each application its placement, and every placement applied to", async () => {
    const { app, first, second, placementOf } = await twoSent();
    const found = await app.read.overview(ADMIN, 1);
    expect(found?.page).toMatchObject({ page: 1, hasMore: false });
    for (const { application, placement } of found!.page.items) {
      expect(placement.id).toBe(application.placementId);
    }
    expect(found?.placements.map(({ id }) => id)).toEqual([
      placementOf(first),
      placementOf(second),
    ]);
  });

  it("is narrowed by status, placement and Host, together", async () => {
    const { app, first, second, placementOf, listed } = await twoSent();
    const { organisationId } = app.placementsOf(placementOf(first));
    await app.decide.select(HOST, app.shown(first), "Yes");
    await expect(listed({ status: "selected" })).resolves.toEqual([first]);
    await expect(listed({ placementId: placementOf(second) })).resolves.toEqual([second]);
    await expect(listed({ organisationId })).resolves.toHaveLength(2);
    await expect(listed({ organisationId: ID })).resolves.toEqual([]);
    await expect(listed({ status: "selected", placementId: placementOf(second) })).resolves.toEqual(
      [],
    );
  });

  it("is narrowed to the days sent, the first and last counted", async () => {
    const { listed } = await twoSent();
    const day = "2030-02-01";
    await expect(listed({ from: day, to: day })).resolves.toHaveLength(2);
    await expect(listed({ from: "2030-02-02" })).resolves.toEqual([]);
    await expect(listed({ to: "2030-01-31" })).resolves.toEqual([]);
  });

  it("is a page at a time, the rest on the next", async () => {
    const { app, first } = await twoSent();
    const sent = app.saved.get(first)!;
    for (let number = 100; number < 121; number += 1) {
      const id = `0b0e6f0c-5d3a-4a64-9a39-${String(number).padStart(12, "0")}`;
      app.saved.set(id, { ...sent, id, number });
    }
    const [one, two] = [1, 2].map((page) => app.read.overview(ADMIN, page));
    expect((await one)?.page).toMatchObject({ page: 1, hasMore: true });
    expect((await one)?.page.items).toHaveLength(20);
    expect((await two)?.page).toMatchObject({ page: 2, hasMore: false });
    expect((await two)?.page.items).toHaveLength(3);
  });

  it("still names every placement when the list is narrowed to none", async () => {
    const { app } = await twoSent();
    const found = await app.read.overview(ADMIN, 1, { status: "paid" });
    expect(found?.page.items).toEqual([]);
    expect(found?.placements).toHaveLength(2);
  });
});

describe("one application as Admin reads it", () => {
  it("comes with its placement and each note signed, the latest first", async () => {
    const { app, first, placementOf } = await twoSent();
    await app.notesOn.add(ADMIN, first, "One");
    await app.notesOn.add(ADMIN, first, "Two");
    const found = await app.read.forReview(ADMIN, first);
    expect(found?.placement.id).toBe(placementOf(first));
    expect(found?.notes.map(({ body }) => body)).toEqual(["Two", "One"]);
    expect(found?.question).toBeUndefined();
  });

  it("signs each note with its writer's name, or their address where there is none", async () => {
    const { app, first } = await twoSent();
    const second = { ...ADMIN, userId: ADMINS[1] };
    await app.notesOn.add(ADMIN, first, "One");
    await app.notesOn.add(second, first, "Two");
    const found = await app.read.forReview(ADMIN, first);
    expect(found?.notes.map(({ by }) => by)).toEqual([NAMES[ADMINS[1]], addressOf(ADMIN.userId)]);
  });
});
