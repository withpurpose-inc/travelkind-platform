// A published placement taken up again to be changed, and taken down (docs/03 §2).
import { describe, expect, it } from "vitest";
import { isBeingRevised, isLive, PLACEMENT_STATUSES, statusAfter } from "../../src";
import { ADMIN, FORM, HOST, idOf, OTHER_HOST, placements, VOLUNTEER } from "./memory";

describe("the moves of a revision", () => {
  it("starts only from a published placement, as a draft", () => {
    for (const status of PLACEMENT_STATUSES) {
      expect(statusAfter(status, "start_revision")).toBe(
        status === "published" ? "draft" : undefined,
      );
    }
  });

  it("can take down a live placement from any status it has been through, but never an archived one", () => {
    for (const status of PLACEMENT_STATUSES) {
      expect(statusAfter(status, "archive", true)).toBe(
        status === "archived" ? undefined : "archived",
      );
    }
  });

  it("can take down, for a placement not published, nothing but a published one", () => {
    for (const status of PLACEMENT_STATUSES) {
      expect(statusAfter(status, "archive")).toBe(status === "published" ? "archived" : undefined);
    }
  });

  it("is being revised once live and no longer as published, until it is published again or taken down", () => {
    const live = { publishedSubmissionId: "s" };
    for (const status of PLACEMENT_STATUSES) {
      expect(isBeingRevised({ ...live, status })).toBe(
        status !== "published" && status !== "archived",
      );
      // Never live, never revised.
      expect(isBeingRevised({ status })).toBe(false);
    }
  });

  it("is live once published and not taken down, whatever the revision has reached", () => {
    expect(isLive({ status: "published", publishedSubmissionId: "s" })).toBe(true);
    expect(isLive({ status: "changes_requested", publishedSubmissionId: "s" })).toBe(true);
    expect(isLive({ status: "archived", publishedSubmissionId: "s" })).toBe(false);
    expect(isLive({ status: "submitted" })).toBe(false);
  });
});

async function revising(title = "Live title") {
  const app = placements();
  const id = await app.publishedOne(title);
  const { slug } = app.current(id);
  const started = await app.develop.startRevision(HOST, app.shown(id));
  return { app, id, slug: slug!, started };
}

describe("starting a revision", () => {
  it("makes the published placement a draft to change, keeping what was published", async () => {
    const { app, id, slug, started } = await revising();
    expect(started).toMatchObject({ outcome: "saved", placement: { status: "draft" } });
    expect(app.current(id)).toMatchObject({ slug, status: "draft" });
    expect(app.current(id).publishedSubmissionId).toBe(app.submitted[0].id);
    // The Host changes it; the public still reads what was approved.
    await app.develop.save(HOST, app.shown(id), app.sent({ title: "Changed title" }));
    const found = await app.read.published(slug, FORM);
    expect(found?.answers.title).toBe("Live title");
  });

  it("goes the same way again as a placement is first sent: submitted, then decided", async () => {
    const { app, id, slug } = await revising();
    await app.develop.save(HOST, app.shown(id), app.sent({ title: "Changed title" }));
    await app.develop.submit(HOST, app.shown(id));
    expect(app.current(id).status).toBe("submitted");
    // Waiting for a decision, it is in the queue and still live.
    expect((await app.read.queue(ADMIN, 1))?.items.map(({ id: queued }) => queued)).toContain(id);
    expect((await app.read.published(slug, FORM))?.answers.title).toBe("Live title");
    await app.review.requestChanges(ADMIN, app.shown(id), app.said);
    expect((await app.read.published(slug, FORM))?.answers.title).toBe("Live title");
    await app.develop.submit(HOST, app.shown(id));
    await app.review.approveAndPublish(ADMIN, app.shown(id), app.said);
    expect(app.current(id)).toMatchObject({ status: "published", slug });
    expect(app.current(id).publishedSubmissionId).toBe(app.submitted.at(-1)?.id);
    expect((await app.read.published(slug, FORM))?.answers.title).toBe("Changed title");
    // Every submission stays in the history.
    expect(app.submitted).toHaveLength(3);
  });

  it.each([
    ["nobody signed in", undefined, "denied"],
    ["an Admin", ADMIN, "denied"],
    ["a Volunteer", VOLUNTEER, "denied"],
    ["another organisation's Host", OTHER_HOST, "none"],
  ])("is refused to %s", async (_, who, outcome) => {
    const app = placements();
    const id = await app.publishedOne();
    await expect(app.develop.startRevision(who, app.shown(id))).resolves.toEqual({ outcome });
    expect(app.current(id).status).toBe("published");
  });

  it.each(["draft", "submitted", "under_review", "changes_requested", "archived"] as const)(
    "is refused for a placement that is %s",
    async (status) => {
      const app = placements();
      const id = await app.drafted();
      app.saved.set(id, { ...app.current(id), status });
      await expect(app.develop.startRevision(HOST, app.shown(id))).resolves.toEqual({
        outcome: "locked",
      });
    },
  );

  it("is refused for no such placement", async () => {
    const app = placements();
    await expect(
      app.develop.startRevision(HOST, { id: idOf(999), recordVersion: 1 }),
    ).resolves.toEqual({ outcome: "none" });
  });

  it("cannot be started twice: the second is from a draft", async () => {
    const { app, id } = await revising();
    await expect(app.develop.startRevision(HOST, app.shown(id))).resolves.toEqual({
      outcome: "locked",
    });
  });

  it("is recorded as a move from published to draft", async () => {
    const { app, id } = await revising();
    expect(app.events.at(-1)).toMatchObject({
      before: { status: "published" },
      after: { status: "draft" },
    });
    expect(app.current(id).status).toBe("draft");
  });
});

describe("taking down a live placement", () => {
  it("is allowed while a revision is under way, which is dropped with the rest", async () => {
    const { app, id, slug } = await revising();
    await app.develop.save(HOST, app.shown(id), app.sent({ title: "Changed title" }));
    await app.develop.submit(HOST, app.shown(id));
    await expect(app.review.archive(ADMIN, app.shown(id))).resolves.toMatchObject({
      outcome: "reviewed",
      placement: { status: "archived" },
    });
    expect(await app.read.published(slug, FORM)).toBeUndefined();
  });

  it("is still refused for a placement that was never published", async () => {
    const app = placements();
    const id = await app.submittedOne();
    await expect(app.review.archive(ADMIN, app.shown(id))).resolves.toEqual({ outcome: "locked" });
  });

  it("is refused to a Host, and cannot be done twice", async () => {
    const { app, id } = await revising();
    await expect(app.review.archive(HOST, app.shown(id))).resolves.toEqual({ outcome: "denied" });
    await app.review.archive(ADMIN, app.shown(id));
    await expect(app.review.archive(ADMIN, app.shown(id))).resolves.toEqual({ outcome: "locked" });
  });
});
