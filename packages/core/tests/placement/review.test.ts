// What an Admin does with a placement, and what is refused (docs/03 §2).
import { describe, expect, it } from "vitest";
import type { reviewPlacements } from "../../src";
import { ADMIN, HOST, placements, VOLUNTEER } from "./memory";

type Review = ReturnType<typeof reviewPlacements>;
const ACTIONS = ["saveNote", "requestChanges", "approveAndPublish"] as const;

describe("a review note", () => {
  it("puts the placement under review, again and again, deciding nothing", async () => {
    const app = placements();
    const id = await app.submittedOne();
    const saved = await app.review.saveNote(ADMIN, app.shown(id), app.said);
    expect(saved).toMatchObject({ outcome: "reviewed", placement: { status: "under_review" } });
    await app.review.saveNote(ADMIN, app.shown(id), { message: " ", note: "[Later]" });
    expect(app.submitted[0]).toMatchObject({ internalNote: "[Later]", decision: undefined });
    expect(app.submitted[0].messageToHost).toBeUndefined();
    // The move is recorded once.
    expect(app.events.filter(({ after }) => after?.status === "under_review")).toHaveLength(1);
  });

  it("is refused from a page shown before another Admin's", async () => {
    const app = placements();
    const id = await app.submittedOne();
    const older = app.shown(id);
    await app.review.saveNote(ADMIN, older, app.said);
    await expect(
      app.review.saveNote(ADMIN, older, { message: "", note: "[Over]" }),
    ).resolves.toEqual({ outcome: "stale" });
    expect(app.submitted[0].internalNote).toBe("[Note]");
  });
});

describe("asking for changes", () => {
  it("tells the Host why, who decided and when", async () => {
    const app = placements();
    const id = await app.submittedOne();
    const result = await app.review.requestChanges(ADMIN, app.shown(id), app.said);
    expect(result).toMatchObject({ placement: { status: "changes_requested" } });
    expect(app.submitted[0]).toMatchObject({
      decision: "changes_requested",
      decidedBy: ADMIN.userId,
      decidedAt: expect.any(Date),
      messageToHost: "[Message]",
      internalNote: "[Note]",
    });
    expect(app.events.at(-1)).toMatchObject({ actorRole: "admin", actorUserId: ADMIN.userId });
  });

  it("tells the Host who submitted it, once, with where to read it", async () => {
    const app = placements();
    const id = await app.submittedOne();
    await app.review.requestChanges(ADMIN, app.shown(id), app.said, () => "https://app.test/p");
    expect(app.onChangesRequested).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      submissionId: app.submitted[0].id,
      userId: HOST.userId,
      link: "https://app.test/p",
    });
  });

  it("tells no one without a link, when refused, or of anything else", async () => {
    const app = placements();
    const id = await app.submittedOne();
    await app.review.requestChanges(ADMIN, app.shown(id), app.said);
    const link = () => "https://x";
    await app.review.requestChanges(ADMIN, app.shown(id), { message: "", note: "" }, link);
    await app.review.saveNote(ADMIN, app.shown(id), app.said, link);
    await app.review.approveAndPublish(ADMIN, app.shown(id), app.said, link);
    expect(app.onChangesRequested).not.toHaveBeenCalled();
  });

  it.each(["", "   \n "])("needs a message, not %j", async (message) => {
    const app = placements();
    const id = await app.submittedOne();
    await expect(
      app.review.requestChanges(ADMIN, app.shown(id), { message, note: "[Note]" }),
    ).resolves.toEqual({
      outcome: "refused",
      findings: [{ key: "message", problem: "required" }],
    });
    expect(app.current(id).status).toBe("submitted");
    expect(app.submitted[0].internalNote).toBeUndefined();
  });

  it("lets the Host revise and resubmit, which leaves the first as it was", async () => {
    const app = placements();
    const id = await app.submittedOne("Original");
    await app.review.requestChanges(ADMIN, app.shown(id), app.said);
    const saved = await app.develop.save(HOST, app.shown(id), app.sent({ title: "Revised" }));
    expect(saved).toMatchObject({ placement: { status: "changes_requested" } });
    await app.develop.submit(HOST, app.shown(id));
    await app.review.approveAndPublish(ADMIN, app.shown(id), { message: "", note: "" });
    expect(app.submitted.map(({ answers, decision }) => [answers.title, decision])).toEqual([
      ["Original", "changes_requested"],
      ["Revised", "approved"],
    ]);
    expect(app.current(id).publishedSubmissionId).toBe(app.submitted[1].id);
  });
});

describe("approving and publishing", () => {
  it("publishes the approved copy under an address made from its title", async () => {
    const app = placements();
    const id = await app.submittedOne("Records & training");
    const result = await app.review.approveAndPublish(ADMIN, app.shown(id), app.said);
    expect(result).toMatchObject({
      placement: {
        status: "published",
        publishedSubmissionId: app.submitted[0].id,
        slug: "records-training-1",
      },
    });
    expect(app.submitted[0].decision).toBe("approved");
  });

  it("tells the Host who submitted it, once, where the public page is, from the placement as published", async () => {
    const app = placements();
    const id = await app.submittedOne("Records");
    await app.review.approveAndPublish(
      ADMIN,
      app.shown(id),
      app.said,
      ({ slug }) => `https://app.test/placements/${slug}`,
    );
    expect(app.onPublished).toHaveBeenCalledExactlyOnceWith(expect.anything(), {
      submissionId: app.submitted[0].id,
      userId: HOST.userId,
      link: "https://app.test/placements/records-1",
    });
    expect(app.onChangesRequested).not.toHaveBeenCalled();
  });

  it("tells no one without a link, or when it was refused as out of date", async () => {
    const app = placements();
    const id = await app.submittedOne();
    const shown = app.shown(id);
    await app.review.approveAndPublish(ADMIN, shown, app.said);
    await app.review.approveAndPublish(ADMIN, shown, app.said, () => "https://x");
    expect(app.onPublished).not.toHaveBeenCalled();
  });

  it("is refused from a page showing an older submission", async () => {
    const app = placements();
    const id = await app.submittedOne();
    const older = app.shown(id);
    await app.review.requestChanges(ADMIN, older, app.said);
    await app.develop.submit(HOST, app.shown(id));
    await expect(app.review.approveAndPublish(ADMIN, older, app.said)).resolves.toEqual({
      outcome: "stale",
    });
    expect(app.current(id).status).toBe("submitted");
  });
});

describe.each(ACTIONS)("%s", (action: keyof Review) => {
  const act = (app: ReturnType<typeof placements>, who: typeof ADMIN | undefined, id: string) =>
    action === "archive"
      ? app.review.archive(who, app.shown(id))
      : app.review[action](who, app.shown(id), app.said);

  it.each([
    ["nobody signed in", undefined],
    ["the placement's Host", HOST],
    ["a Volunteer", VOLUNTEER],
  ])("is refused to %s", async (_, who) => {
    const app = placements();
    const id = await app.submittedOne();
    await expect(act(app, who, id)).resolves.toEqual({ outcome: "denied" });
    expect(app.current(id).status).toBe("submitted");
  });

  it("is refused for a draft, and after publication", async () => {
    const app = placements();
    for (const id of [await app.drafted(), await app.publishedOne()]) {
      await expect(act(app, ADMIN, id)).resolves.toEqual({ outcome: "locked" });
    }
  });

  it("refuses text that is too long, in either box", async () => {
    const app = placements();
    const id = await app.submittedOne();
    const long = "x".repeat(4001);
    const result = await app.review[action as (typeof ACTIONS)[number]](ADMIN, app.shown(id), {
      message: long,
      note: long,
    });
    expect(result).toEqual({
      outcome: "refused",
      findings: [
        { key: "message", problem: "too_long" },
        { key: "note", problem: "too_long" },
      ],
    });
  });
});

describe("archiving", () => {
  it("takes a published placement out of sight, keeping what was published", async () => {
    const app = placements();
    const id = await app.publishedOne("Kept");
    const { slug, publishedSubmissionId } = app.current(id);
    const result = await app.review.archive(ADMIN, app.shown(id));
    expect(result).toMatchObject({
      placement: { status: "archived", slug, publishedSubmissionId },
    });
    expect(app.events.at(-1)).toMatchObject({ after: { status: "archived" } });
  });

  it("is only for a published one, and only for an Admin", async () => {
    const app = placements();
    const waiting = await app.submittedOne();
    await expect(app.review.archive(ADMIN, app.shown(waiting))).resolves.toEqual({
      outcome: "locked",
    });
    const published = await app.publishedOne();
    await expect(app.review.archive(HOST, app.shown(published))).resolves.toEqual({
      outcome: "denied",
    });
  });
});
