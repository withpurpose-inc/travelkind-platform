// What a Volunteer does with an application before it is decided (docs/03 §3).
import { describe, expect, it, vi } from "vitest";
import { actor, ADMIN, applications, HOST, idOf, NOT_APPLICANTS, VOLUNTEER } from "./memory";

const BOTH = actor("host", "host_member", "volunteer");

describe("starting an application", () => {
  it("makes a draft for the published placement, and records it", async () => {
    const app = applications();
    const slug = await app.publishedSlug();
    const result = await app.apply.start(VOLUNTEER, slug);
    expect(result).toMatchObject({
      outcome: "started",
      application: {
        status: "draft",
        answers: {},
        number: 1,
        volunteerId: VOLUNTEER.userId,
        formVersion: 1,
      },
    });
    expect(result).toMatchObject({
      application: { placementId: await app.publishedPlacement() },
    });
    expect(app.events.at(-1)).toMatchObject({
      action: "application.created",
      entityType: "application",
      actorRole: "volunteer",
      actorUserId: VOLUNTEER.userId,
      after: { status: "draft" },
    });
  });

  it("answers with the application a Volunteer has already, whatever its status", async () => {
    const app = applications();
    const id = await app.started();
    const again = await app.apply.start(VOLUNTEER, await app.publishedSlug());
    expect(again).toMatchObject({ outcome: "exists", application: { id } });
    expect(app.saved.size).toBe(1);
  });

  it("answers 'stale' when another start made it first", async () => {
    const app = applications();
    const slug = await app.publishedSlug();
    await app.started();
    const list = vi.spyOn(app.repository, "list").mockResolvedValueOnce([]);
    expect(await app.apply.start(VOLUNTEER, slug)).toEqual({ outcome: "stale" });
    list.mockRestore();
  });

  it("is refused for a placement that is not published", async () => {
    const app = applications();
    await expect(app.apply.start(VOLUNTEER, "no-such-placement")).resolves.toEqual({
      outcome: "unavailable",
    });
    expect(app.saved.size).toBe(0);
  });

  it("is refused for one that has been taken down", async () => {
    const app = applications();
    const slug = await app.publishedSlug();
    await app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));
    await expect(app.apply.start(VOLUNTEER, slug)).resolves.toEqual({ outcome: "unavailable" });
  });

  it("is refused to a Host member's own organisation's placement, though they hold the Volunteer role", async () => {
    const app = applications();
    await expect(app.apply.start(BOTH, await app.publishedSlug())).resolves.toEqual({
      outcome: "own_placement",
    });
    expect(app.saved.size).toBe(0);
  });

  it("is allowed to a Host member of another organisation who holds the Volunteer role", async () => {
    const app = applications();
    const other = actor("other", "host_member", "volunteer");
    const result = await app.apply.start(other, await app.publishedSlug());
    expect(result).toMatchObject({ outcome: "started" });
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Host", HOST],
    ["an Admin", ADMIN],
    ["a Volunteer who has not verified their address", { ...VOLUNTEER, emailVerified: false }],
  ])("is refused to %s", async (_, who) => {
    const app = applications();
    await expect(app.apply.start(who, await app.publishedSlug())).resolves.toEqual({
      outcome: "denied",
    });
    expect(app.saved.size).toBe(0);
  });
});

describe("saving an application", () => {
  it("keeps the answers and moves the version, with no record of the same status", async () => {
    const app = applications();
    const id = await app.started();
    const result = await app.apply.save(VOLUNTEER, app.shown(id), app.sent({ name: "Vee" }));
    expect(result).toMatchObject({
      outcome: "saved",
      application: { status: "draft", answers: { name: "Vee" }, version: 2 },
    });
    expect(app.events.map(({ action }) => action)).not.toContain("application.status_changed");
  });

  it("refuses an answer its field does not take, and keeps what was saved", async () => {
    const app = applications();
    const id = await app.drafted();
    const result = await app.apply.save(VOLUNTEER, app.shown(id), app.sent({ name: "Two\nlines" }));
    expect(result).toEqual({
      outcome: "refused",
      findings: [{ key: "name", problem: "not_one_line" }],
    });
    expect(app.current(id).answers).toMatchObject({ name: "Vee Olunteer" });
  });

  it("is refused from a form of another version", async () => {
    const app = applications();
    const id = await app.started();
    const result = await app.apply.save(VOLUNTEER, app.shown(id), { ...app.sent({}), version: 9 });
    expect(result).toEqual({ outcome: "other_version" });
  });

  it("is refused once it has been sent, and when it was changed since it was shown", async () => {
    const app = applications();
    const id = await app.drafted();
    const stale = app.shown(id);
    await app.apply.save(VOLUNTEER, app.shown(id), app.sent({ ...app.COMPLETE, name: "Later" }));
    await expect(app.apply.save(VOLUNTEER, stale, app.sent(app.COMPLETE))).resolves.toEqual({
      outcome: "stale",
    });
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toMatchObject({
      outcome: "submitted",
    });
    await expect(
      app.apply.save(VOLUNTEER, app.shown(id), app.sent({ name: "Late" })),
    ).resolves.toEqual({ outcome: "locked" });
  });

  it("is refused for another Volunteer's, as for one that isn't there", async () => {
    const app = applications();
    const id = await app.drafted();
    const other = actor("someone", "volunteer");
    await expect(app.apply.save(other, app.shown(id), app.sent({}))).resolves.toEqual({
      outcome: "none",
    });
    await expect(
      app.apply.save(VOLUNTEER, { id: idOf(999), recordVersion: 1 }, app.sent({})),
    ).resolves.toEqual({ outcome: "none" });
    await expect(
      app.apply.save(VOLUNTEER, { id: "not-an-id", recordVersion: 1 }, app.sent({})),
    ).resolves.toEqual({ outcome: "none" });
  });

  it.each(NOT_APPLICANTS)("is refused to %s", async (_, who) => {
    const app = applications();
    const id = await app.drafted();
    await expect(app.apply.save(who, app.shown(id), app.sent({}))).resolves.toEqual({
      outcome: "denied",
    });
  });
});
