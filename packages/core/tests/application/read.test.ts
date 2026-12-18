// Who reads which application, and how much of it (docs/04).
import { describe, expect, it } from "vitest";
import { actor, ADMIN, applications, HOST, OTHER_HOST, VOLUNTEER } from "./memory";

const EMAIL = "volunteer@example.test";
const SOMEONE = actor("someone", "volunteer");

async function withAll() {
  const app = applications();
  const draft = await app.drafted();
  const sent = await app.otherSubmitted();
  return { app, draft, sent };
}

describe("a Host reading candidates", () => {
  it("reads what the Volunteer wrote from the moment it was sent, without their contact", async () => {
    const { app, sent } = await withAll();
    const found = await app.read.candidate(HOST, sent);
    expect(found?.application).toMatchObject({ status: "submitted", answers: app.COMPLETE });
    expect(found?.contact).toBeUndefined();
    expect(found).not.toHaveProperty("notes");
  });

  it("is given the contact only from selection, while the Volunteer stays in", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const contactAt = async () => (await app.read.candidate(HOST, id))?.contact;
    expect(await contactAt()).toBeUndefined();
    await app.decide.select(HOST, app.shown(id), "Yes");
    expect(await contactAt()).toEqual({ email: EMAIL });
    await app.respond.decline(VOLUNTEER, app.shown(id));
    expect(await contactAt()).toBeUndefined();
  });

  it("is given no contact when the Volunteer was not selected or withdrew", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await app.decide.notSelect(HOST, app.shown(id), "No");
    expect((await app.read.candidate(HOST, id))?.contact).toBeUndefined();
  });

  it("reads no draft, and nothing of another organisation's placements", async () => {
    const { app, draft, sent } = await withAll();
    await expect(app.read.candidate(HOST, draft)).resolves.toBeUndefined();
    await expect(app.read.candidate(OTHER_HOST, sent)).resolves.toBeUndefined();
    const ours = await app.read.listCandidates(HOST, 1);
    expect(ours?.items.map(({ id }) => id)).toEqual([sent]);
    const theirs = await app.read.listCandidates(OTHER_HOST, 1);
    expect(theirs?.items).toEqual([]);
  });

  it("is refused to a Volunteer, an Admin and nobody", async () => {
    const { app, sent } = await withAll();
    for (const who of [VOLUNTEER, ADMIN, undefined]) {
      await expect(app.read.candidate(who, sent)).resolves.toBeUndefined();
      await expect(app.read.listCandidates(who, 1)).resolves.toBeUndefined();
      await expect(app.read.countCandidates(who)).resolves.toBeUndefined();
    }
  });

  it("counts those waiting for a decision, and lists by status and placement", async () => {
    const { app, sent } = await withAll();
    await expect(app.read.countCandidates(HOST)).resolves.toEqual({ submitted: 1 });
    const none = await app.read.listCandidates(HOST, 1, { statuses: ["selected"] });
    expect(none?.items).toEqual([]);
    const placementId = await app.publishedPlacement();
    const some = await app.read.listCandidates(HOST, 1, { statuses: ["submitted"], placementId });
    expect(some?.items.map(({ id }) => id)).toEqual([sent]);
  });
});

describe("Admin reading every application that was sent", () => {
  it("reads one with the contact at every stage, and the notes", async () => {
    const { app, sent } = await withAll();
    await app.notesOn.add(ADMIN, sent, "Check availability");
    const found = await app.read.forReview(ADMIN, sent);
    expect(found?.application.answers).toEqual(app.COMPLETE);
    expect(found?.contact).toEqual({ email: "someone@example.test" });
    expect(found?.notes).toMatchObject([{ body: "Check availability", adminUserId: "admin" }]);
  });

  it("reads no draft, and lists only what was sent", async () => {
    const { app, draft, sent } = await withAll();
    await expect(app.read.forReview(ADMIN, draft)).resolves.toBeUndefined();
    const found = await app.read.overview(ADMIN, 1);
    expect(found?.page.items.map(({ application }) => application.id)).toEqual([sent]);
    await expect(app.read.countOverview(ADMIN)).resolves.toEqual({ submitted: 1 });
  });

  it("is refused to a Host, a Volunteer and nobody", async () => {
    const { app, sent } = await withAll();
    for (const who of [HOST, VOLUNTEER, undefined]) {
      await expect(app.read.forReview(who, sent)).resolves.toBeUndefined();
      await expect(app.read.overview(who, 1)).resolves.toBeUndefined();
    }
  });
});

describe("the notes Admin writes", () => {
  it("are in no use case's answer but Admin's", async () => {
    const { app, sent } = await withAll();
    await app.notesOn.add(ADMIN, sent, "Private");
    const answers = JSON.stringify([
      await app.read.candidate(HOST, sent),
      await app.read.mine(SOMEONE, sent),
      await app.read.listCandidates(HOST, 1),
      await app.read.myApplications(SOMEONE, 1),
    ]);
    expect(answers).not.toContain("Private");
  });
});
