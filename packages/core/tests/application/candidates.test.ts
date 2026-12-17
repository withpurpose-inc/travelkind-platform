// What a Host's pages are drawn from: each candidate beside the placement applied
// to, and the placements that have any.
import { describe, expect, it } from "vitest";
import { actor, ADMIN, applications, HOST, OTHER_HOST, VOLUNTEER } from "./memory";

type App = ReturnType<typeof applications>;

// One application to each of two placements: the first decided, the second waiting.
async function twoPlacements() {
  const app = applications();
  const decided = await app.selectedOne();
  const waiting = await app.otherDraft();
  await app.apply.submit(VOLUNTEER, app.shown(waiting));
  return { app, decided, waiting };
}

const groupsOf = async (app: App, shown = 5) =>
  (await app.read.candidateGroups(HOST, shown))!.map(({ placement, counts, latest }) => ({
    placement: placement.id,
    counts,
    latest: latest.map(({ id }) => id),
  }));

describe("a candidate", () => {
  it("is read with the placement applied to and the question as it was answered", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const [version] = app.submitted;
    app.submitted[0] = {
      ...version,
      answers: { ...version.answers, applicant_question: "Which registers?" },
    };
    const found = await app.read.candidate(HOST, id);
    expect(found?.placement.id).toBe(await app.publishedPlacement());
    expect(found?.question).toBe("Which registers?");
  });

  it("has no question where the Host asked none", async () => {
    const app = applications();
    const id = await app.submittedOne();
    expect((await app.read.candidate(HOST, id))?.question).toBeUndefined();
  });

  it("may be decided on while it waits, and not afterwards", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const mayDecide = async () => (await app.read.candidate(HOST, id))?.mayDecide;
    expect(await mayDecide()).toBe(true);
    await app.decide.select(HOST, app.shown(id), "");
    expect(await mayDecide()).toBe(false);
  });
});

describe("a Host whose organisation is not active", () => {
  it("reads who applied, and may not decide", async () => {
    const app = applications();
    const id = await app.submittedOne();
    app.deactivate();
    await expect(app.read.candidate(HOST, id)).resolves.toMatchObject({ mayDecide: false });
  });
});

describe("the placements that have candidates", () => {
  it("puts those with someone waiting first, with the counts and the latest of each", async () => {
    const { app, decided, waiting } = await twoPlacements();
    expect(await groupsOf(app)).toEqual([
      { placement: app.current(waiting).placementId, counts: { submitted: 1 }, latest: [waiting] },
      { placement: app.current(decided).placementId, counts: { selected: 1 }, latest: [decided] },
    ]);
  });

  it("orders those with as many waiting by the placement's own number", async () => {
    const app = applications();
    const first = await app.selectedOne();
    const second = await app.otherDraft();
    await app.apply.submit(VOLUNTEER, app.shown(second));
    await app.decide.select(HOST, app.shown(second), "");
    expect((await groupsOf(app)).map(({ placement }) => placement)).toEqual(
      [first, second].map((id) => app.current(id).placementId),
    );
  });

  it("gives no more of each than asked for, and counts them all", async () => {
    const app = applications();
    await app.submittedOne();
    await app.otherSubmitted();
    const [group] = await groupsOf(app, 1);
    expect(group.counts).toEqual({ submitted: 2 });
    expect(group.latest).toHaveLength(1);
  });

  it("holds no draft, and nothing of another organisation", async () => {
    const app = applications();
    await app.drafted();
    await expect(app.read.candidateGroups(HOST, 5)).resolves.toEqual([]);
    await app.otherSubmitted();
    await expect(app.read.candidateGroups(OTHER_HOST, 5)).resolves.toEqual([]);
  });

  it("is refused to a Volunteer, an Admin, a member without the Host role and nobody", async () => {
    const app = applications();
    await app.submittedOne();
    const roleless = actor(HOST.userId, "volunteer");
    for (const who of [VOLUNTEER, ADMIN, roleless, undefined]) {
      await expect(app.read.candidateGroups(who, 5)).resolves.toBeUndefined();
    }
  });
});
