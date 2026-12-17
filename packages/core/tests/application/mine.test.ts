// What a Volunteer reads of their own applications, and may still do about each.
import { describe, expect, it } from "vitest";
import { PAGE_SIZE } from "../../src";
import { setting } from "../fee/memory";
import { actor, ADMIN, applications, HOST, NOT_APPLICANTS, VOLUNTEER } from "./memory";

const SOMEONE = actor("someone", "volunteer");
const NOTHING = { commit: false, decline: false, withdraw: false, discard: false };

type App = ReturnType<typeof applications>;

const mayOf = async (app: App, id: string) => (await app.read.mine(VOLUNTEER, id))?.may;

const takeDown = async (app: App) =>
  app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));

describe("a Volunteer reading their own", () => {
  it("reads what they wrote, and the public part alone of what they applied to", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const read = await app.read.mine(VOLUNTEER, id);
    expect(read?.application).toMatchObject({ status: "submitted", answers: app.COMPLETE });
    expect(read?.placement).toEqual({
      answers: expect.objectContaining({ title: "A made-up placement" }),
      slug: await app.publishedSlug(),
    });
    expect(read).not.toHaveProperty("notes");
    expect(read?.offer).toBeUndefined();
    expect(read?.fee).toBeUndefined();
  });

  it("gives nothing of what they applied to but the public fields", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const applied = app.saved.get(id)!.placementSubmissionId;
    const at = app.submitted.findIndex((submission) => submission.id === applied);
    const held = app.submitted[at];
    app.submitted[at] = { ...held, answers: { ...held.answers, internal_note: "Held back" } };
    const read = await app.read.mine(VOLUNTEER, id);
    expect(read?.placement.answers).toEqual(held.answers);
  });

  it("keeps what they applied to once it is taken down, with no page to go to", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await takeDown(app);
    const read = await app.read.mine(VOLUNTEER, id);
    expect(read?.placement.slug).toBeUndefined();
    expect(read?.placement.answers).toMatchObject({ title: "A made-up placement" });
    expect((await app.read.myApplications(VOLUNTEER, 1))?.items[0]?.placement).toEqual(
      read?.placement,
    );
  });

  it("offers each step only where the application stands for it", async () => {
    const app = applications();
    const id = await app.drafted();
    expect(await mayOf(app, id)).toEqual({ ...NOTHING, discard: true });
    await app.apply.submit(VOLUNTEER, app.shown(id));
    expect(await mayOf(app, id)).toEqual({ ...NOTHING, withdraw: true });
    await app.decide.select(HOST, app.shown(id), "");
    expect(await mayOf(app, id)).toEqual({
      ...NOTHING,
      commit: true,
      decline: true,
      withdraw: true,
    });
    await app.respond.decline(VOLUNTEER, app.shown(id));
    expect(await mayOf(app, id)).toEqual(NOTHING);
  });

  it("shows the fee asked now to one selected, and the fee quoted once committed", async () => {
    const app = applications({ settings: [setting({ daysAfterCommitment: 14 })] });
    const id = await app.selectedOne();
    const offered = await app.read.mine(VOLUNTEER, id);
    expect(offered?.offer).toMatchObject({ feeSettingId: "f1", daysAfterCommitment: 14 });
    await app.commit.commit(VOLUNTEER, app.shown(id), "f1");
    const committed = await app.read.mine(VOLUNTEER, id);
    expect(committed?.offer).toBeUndefined();
    expect(committed?.fee).toMatchObject({ quote: { applicationId: id }, payable: false });
  });

  it("says a fee due straight away is payable", async () => {
    const app = applications({ settings: [setting({ daysAfterCommitment: 0 })] });
    const id = await app.selectedOne();
    await app.commit.commit(VOLUNTEER, app.shown(id), "f1");
    expect((await app.read.mine(VOLUNTEER, id))?.fee?.payable).toBe(true);
  });

  it("offers no commitment with no fee set, or once the placement is taken down", async () => {
    const none = applications({ settings: [] });
    const a = await none.selectedOne();
    expect(await none.read.mine(VOLUNTEER, a)).toMatchObject({
      offer: undefined,
      may: { commit: false, decline: true },
    });
    const gone = applications();
    const b = await gone.selectedOne();
    await takeDown(gone);
    expect(await mayOf(gone, b)).toMatchObject({ commit: false, decline: true, withdraw: true });
  });

  it("lists them the latest changed first, and counts them", async () => {
    const app = applications();
    const first = await app.drafted();
    const second = await app.otherDraft();
    const page = await app.read.myApplications(VOLUNTEER, 1);
    expect(page?.items.map(({ application }) => application.id)).toEqual([second, first]);
    expect(page).toMatchObject({ page: 1, hasMore: false });
    await app.apply.submit(VOLUNTEER, app.shown(first));
    await expect(app.read.countMine(VOLUNTEER)).resolves.toEqual({ draft: 1, submitted: 1 });
    const sent = await app.read.myApplications(VOLUNTEER, 1, { statuses: ["submitted"] });
    expect(sent?.items.map(({ application }) => application.id)).toEqual([first]);
  });

  it("lists them a page at a time", async () => {
    const app = applications();
    const oldest = await app.drafted();
    for (let more = 0; more < PAGE_SIZE; more += 1) await app.otherDraft();
    const first = await app.read.myApplications(VOLUNTEER, 1);
    expect(first?.items).toHaveLength(PAGE_SIZE);
    expect(first).toMatchObject({ page: 1, hasMore: true });
    const second = await app.read.myApplications(VOLUNTEER, 2);
    expect(second?.items.map(({ application }) => application.id)).toEqual([oldest]);
    expect(second).toMatchObject({ page: 2, hasMore: false });
  });

  it("reads no one else's, and the others read none of theirs", async () => {
    const app = applications();
    const draft = await app.drafted();
    const sent = await app.otherSubmitted();
    await expect(app.read.mine(SOMEONE, draft)).resolves.toBeUndefined();
    await expect(app.read.mine(VOLUNTEER, sent)).resolves.toBeUndefined();
    await expect(app.read.mine(VOLUNTEER, "not-an-id")).resolves.toBeUndefined();
    for (const [, who] of NOT_APPLICANTS) {
      await expect(app.read.mine(who, draft)).resolves.toBeUndefined();
      await expect(app.read.myApplications(who, 1)).resolves.toBeUndefined();
      await expect(app.read.countMine(who)).resolves.toBeUndefined();
    }
  });
});
