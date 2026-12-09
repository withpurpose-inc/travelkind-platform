// Reading placements: whose, and how much of them (docs/04).
import { describe, expect, it } from "vitest";
import { PAGE_SIZE } from "../../src";
import { ADMIN, HOST, idOf, organisation, OTHER_HOST, placements, VOLUNTEER } from "./memory";

const titles = (page?: { items: ReadonlyArray<{ answers: Record<string, unknown> }> }) =>
  page?.items.map(({ answers }) => answers.title);

describe("a Host reading", () => {
  it("lists their own placements, the latest changed first", async () => {
    const app = placements();
    await app.drafted("One");
    await app.drafted("Two");
    await app.drafted("Theirs", OTHER_HOST);
    expect(titles(await app.read.listOwn(HOST, 1))).toEqual(["Two", "One"]);
  });

  it("counts their own placements by status", async () => {
    const app = placements();
    await app.drafted("One");
    await app.drafted("Two");
    await app.submittedOne();
    await app.drafted("Theirs", OTHER_HOST);
    await expect(app.read.countOwn(HOST)).resolves.toEqual({ draft: 2, submitted: 1 });
  });

  it("counts what is in the queue for an Admin, never a draft's, whoever's it is", async () => {
    const app = placements();
    await app.submittedOne();
    await app.publishedOne();
    await app.drafted("Draft", OTHER_HOST);
    await expect(app.read.countQueue(ADMIN)).resolves.toEqual({
      draft: 1,
      submitted: 1,
      published: 1,
    });
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Host", HOST],
  ])("counts the queue for %s as nothing", async (_, who) => {
    await expect(placements().read.countQueue(who)).resolves.toBeUndefined();
  });

  it.each([
    ["nobody signed in", undefined],
    ["an Admin who is not a Host", ADMIN],
  ])("counts nothing for %s", async (_, who) => {
    await expect(placements().read.countOwn(who)).resolves.toBeUndefined();
  });

  it("sees a decision's message, and never the internal note", async () => {
    const app = placements();
    const id = await app.submittedOne();
    await app.review.requestChanges(ADMIN, app.shown(id), app.said);
    const record = await app.read.own(HOST, id);
    expect(record?.placement.id).toBe(id);
    expect(record?.submissions[0]).toMatchObject({ messageToHost: "[Message]" });
    expect(record?.submissions[0]).toMatchObject({ decision: "changes_requested" });
    expect(record?.submissions[0].internalNote).toBeUndefined();
    expect(record?.submissions[0].decidedBy).toBeUndefined();
    expect(JSON.stringify(record)).not.toContain("[Note]");
  });

  it("sees no message that an Admin is still writing", async () => {
    const app = placements();
    const id = await app.submittedOne();
    await app.review.saveNote(ADMIN, app.shown(id), app.said);
    const record = await app.read.own(HOST, id);
    expect(record?.placement.status).toBe("under_review");
    expect(JSON.stringify(record)).not.toMatch(/\[Message\]|\[Note\]/);
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Volunteer", VOLUNTEER],
    ["another organisation's Host", OTHER_HOST],
    ["an Admin who is not its Host", ADMIN],
  ])("gives %s nothing of one placement", async (_, who) => {
    const app = placements();
    const id = await app.drafted();
    await expect(app.read.own(who, id)).resolves.toBeUndefined();
  });

  it("tells someone with no organisation apart from one with no placements", async () => {
    const app = placements(organisation());
    await expect(app.read.listOwn(OTHER_HOST, 1)).resolves.toBeUndefined();
    await expect(app.read.listOwn(HOST, 1)).resolves.toMatchObject({ items: [] });
  });
});

describe("an Admin reading", () => {
  it("queues every placement but the drafts", async () => {
    const app = placements();
    await app.drafted("Draft");
    await app.submittedOne("Waiting");
    await app.publishedOne("Out");
    expect(titles(await app.read.queue(ADMIN, 1))).toEqual(["Out", "Waiting"]);
    expect(titles(await app.read.queue(ADMIN, 1, "submitted"))).toEqual(["Waiting"]);
    expect(titles(await app.read.queue(ADMIN, 1, "draft"))).toEqual([]);
  });

  it("pages the queue", async () => {
    const app = placements();
    for (let at = 0; at <= PAGE_SIZE; at += 1) await app.submittedOne(`No ${at}`);
    await expect(app.read.queue(ADMIN, 1)).resolves.toMatchObject({ hasMore: true });
    expect(titles(await app.read.queue(ADMIN, 2))).toEqual(["No 0"]);
  });

  it("reads any placement, a draft too, with the notes", async () => {
    const app = placements();
    const draft = await app.drafted("Draft");
    const waiting = await app.submittedOne();
    await app.review.saveNote(ADMIN, app.shown(waiting), app.said);
    await expect(app.read.forReview(ADMIN, draft)).resolves.toMatchObject({ submissions: [] });
    const record = await app.read.forReview(ADMIN, waiting);
    expect(record?.submissions[0]).toMatchObject({
      messageToHost: "[Message]",
      internalNote: "[Note]",
    });
  });

  it.each(["not-an-id", idOf(999)])("finds nothing at %s", async (id) => {
    const app = placements();
    await expect(app.read.forReview(ADMIN, id)).resolves.toBeUndefined();
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Host", HOST],
    ["a Volunteer", VOLUNTEER],
  ])("is not for %s", async (_, who) => {
    const app = placements();
    const id = await app.submittedOne();
    await expect(app.read.forReview(who, id)).resolves.toBeUndefined();
    await expect(app.read.queue(who, 1)).resolves.toBeUndefined();
  });
});
