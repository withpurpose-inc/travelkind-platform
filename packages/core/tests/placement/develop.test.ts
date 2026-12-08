// What a Host does with a placement, and what is refused (docs/03 §2).
import { describe, expect, it } from "vitest";
import { HOST, idOf, organisation, OTHER_HOST, placements, VOLUNTEER, ADMIN } from "./memory";

describe("starting a placement", () => {
  it("makes an empty draft with the next number, and records it", async () => {
    const app = placements();
    const first = await app.develop.create(HOST);
    const second = await app.develop.create(OTHER_HOST);
    expect(first).toMatchObject({
      outcome: "saved",
      placement: { status: "draft", answers: {}, formVersion: 2, number: 1 },
    });
    expect(second).toMatchObject({ placement: { number: 2, organisationId: idOf(2) } });
    expect(app.events[0]).toMatchObject({
      action: "placement.created",
      entityType: "placement",
      actorRole: "host_member",
      actorUserId: HOST.userId,
      after: { status: "draft" },
    });
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Volunteer", VOLUNTEER],
    ["an Admin", ADMIN],
  ])("is refused to %s", async (_, who) => {
    const app = placements();
    await expect(app.develop.create(who)).resolves.toEqual({ outcome: "denied" });
    expect(app.saved.size).toBe(0);
  });

  it("is refused until the organisation is active", async () => {
    const app = placements(organisation({ status: "ready_to_sign" }));
    await expect(app.develop.create(HOST)).resolves.toEqual({ outcome: "denied" });
    expect(app.events).toEqual([]);
  });
});

describe("saving a placement", () => {
  it("keeps the answers and moves the version, leaving no record of the same status", async () => {
    const app = placements();
    const id = await app.drafted("First");
    // As one saved before the form last changed.
    app.saved.set(id, { ...app.current(id), formVersion: 1 });
    const result = await app.develop.save(HOST, app.shown(id), app.sent({ title: "Second" }));
    expect(result).toMatchObject({
      outcome: "saved",
      placement: { status: "draft", answers: { title: "Second" }, version: 3, formVersion: 2 },
    });
    expect(app.events.map(({ action }) => action)).toEqual(["placement.created"]);
  });

  it("refuses an answer its field does not take, and keeps what was saved", async () => {
    const app = placements();
    const id = await app.drafted("First");
    const result = await app.develop.save(
      HOST,
      app.shown(id),
      app.sent({ title: "x".repeat(201) }),
    );
    expect(result).toEqual({
      outcome: "refused",
      findings: [{ key: "title", problem: "too_long" }],
    });
    expect(app.current(id).answers).toEqual({ title: "First" });
  });

  it("is refused from a form of another version", async () => {
    const app = placements();
    const id = await app.drafted();
    const sent = { ...app.sent({ title: "x" }), version: 1 };
    await expect(app.develop.save(HOST, app.shown(id), sent)).resolves.toEqual({
      outcome: "other_version",
    });
  });

  it("is refused from a page shown before the latest change", async () => {
    const app = placements();
    const id = await app.drafted("First");
    const older = app.shown(id);
    await app.develop.save(HOST, older, app.sent({ title: "Second" }));
    await expect(app.develop.save(HOST, older, app.sent({ title: "Third" }))).resolves.toEqual({
      outcome: "stale",
    });
    expect(app.current(id).answers).toEqual({ title: "Second" });
  });

  it("says locked, not stale, to an editor left open while it was published", async () => {
    const app = placements();
    const id = await app.drafted();
    const older = app.shown(id);
    await app.develop.submit(HOST, older);
    await app.review.approveAndPublish(ADMIN, app.shown(id), app.said);
    await expect(app.develop.save(HOST, older, app.sent({ title: "Late" }))).resolves.toEqual({
      outcome: "locked",
    });
  });

  it.each(["submitted", "under_review", "published", "archived"] as const)(
    "is refused once it is %s, even from the latest page",
    async (status) => {
      const app = placements();
      const id = await app.drafted("First");
      app.saved.set(id, { ...app.current(id), status });
      const result = await app.develop.save(HOST, app.shown(id), app.sent({ title: "No" }));
      expect(result).toEqual({ outcome: "locked" });
      expect(app.current(id).answers).toEqual({ title: "First" });
    },
  );

  it.each([
    ["nobody signed in", undefined, "denied"],
    ["an Admin", ADMIN, "denied"],
    ["another organisation's Host", OTHER_HOST, "none"],
  ])("is refused to %s", async (_, who, outcome) => {
    const app = placements();
    const id = await app.drafted("First");
    const result = await app.develop.save(who, app.shown(id), app.sent({ title: "No" }));
    expect(result).toEqual({ outcome });
    expect(app.current(id).answers).toEqual({ title: "First" });
  });

  it.each(["not-an-id", idOf(999)])("finds no placement %s", async (id) => {
    const app = placements();
    const result = await app.develop.save(HOST, { id, recordVersion: 1 }, app.sent({}));
    expect(result).toEqual({ outcome: "none" });
  });

  it("changes only the one saved", async () => {
    const app = placements();
    const first = await app.drafted("First");
    const second = await app.drafted("Second");
    const untouched = app.shown(second);
    await app.develop.save(HOST, app.shown(first), app.sent({ title: "Changed" }));
    expect(app.current(second).answers).toEqual({ title: "Second" });
    await expect(app.develop.submit(HOST, untouched)).resolves.toMatchObject({
      outcome: "submitted",
    });
  });
});

describe("submitting a placement", () => {
  it("keeps a copy of what the form asks, and records the move", async () => {
    const app = placements();
    const id = await app.drafted("Mine");
    app.saved.set(id, { ...app.current(id), answers: { title: "Mine", old_question: "gone" } });
    const result = await app.develop.submit(HOST, app.shown(id));
    expect(result).toMatchObject({ outcome: "submitted", placement: { status: "submitted" } });
    expect(app.submitted).toMatchObject([
      { placementId: id, submittedBy: HOST.userId, formVersion: 2 },
    ]);
    expect(app.submitted[0].answers).toEqual({ title: "Mine" });
    expect(app.current(id).currentSubmissionId).toBe(app.submitted[0].id);
    expect(app.events.at(-1)).toMatchObject({
      action: "placement.status_changed",
      before: { status: "draft" },
      after: { status: "submitted" },
    });
  });

  it("lists what is missing, and submits nothing", async () => {
    const app = placements();
    const made = await app.develop.create(HOST);
    if (made.outcome !== "saved") throw new Error(made.outcome);
    await expect(app.develop.submit(HOST, app.shown(made.placement.id))).resolves.toEqual({
      outcome: "incomplete",
      findings: [{ key: "title", problem: "required" }],
    });
    expect(app.submitted).toEqual([]);
    expect(app.current(made.placement.id).status).toBe("draft");
  });

  it("is refused a second time", async () => {
    const app = placements();
    const id = await app.submittedOne();
    await expect(app.develop.submit(HOST, app.shown(id))).resolves.toEqual({ outcome: "locked" });
    expect(app.submitted).toHaveLength(1);
  });

  it.each([
    ["an Admin", ADMIN, "denied"],
    ["another organisation's Host", OTHER_HOST, "none"],
    ["nobody signed in", undefined, "denied"],
  ])("is refused to %s", async (_, who, outcome) => {
    const app = placements();
    const id = await app.drafted();
    await expect(app.develop.submit(who, app.shown(id))).resolves.toEqual({ outcome });
    expect(app.submitted).toEqual([]);
  });
});
