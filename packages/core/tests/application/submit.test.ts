// Sending an application, and throwing a draft away (docs/03 §3).
import { describe, expect, it } from "vitest";
import { actor, ADMIN, applications, HOST, idOf, NOT_APPLICANTS, VOLUNTEER } from "./memory";

describe("sending an application", () => {
  it("sends a complete one: stamps when, names the version applied to, and records the move", async () => {
    const app = applications();
    const id = await app.drafted();
    const result = await app.apply.submit(VOLUNTEER, app.shown(id));
    const placement = app.placementsOf(await app.publishedPlacement());
    expect(result).toMatchObject({
      outcome: "submitted",
      application: {
        status: "submitted",
        placementSubmissionId: placement.publishedSubmissionId,
        submittedAt: expect.any(Date),
        answers: app.COMPLETE,
      },
    });
    expect(app.events.at(-1)).toMatchObject({
      action: "application.status_changed",
      actorRole: "volunteer",
      before: { status: "draft" },
      after: { status: "submitted" },
    });
  });

  it("names the version of the placement that is published when it is sent, not when it was started", async () => {
    const app = applications();
    const id = await app.drafted();
    const placement = app.placementsOf(await app.publishedPlacement());
    const first = app.submitted.find(({ id: one }) => one === placement.publishedSubmissionId)!;
    // The Host's revision is approved while the draft waits.
    const revised = { ...first, id: idOf(900) };
    app.submitted.push(revised);
    app.placementsSaved.set(placement.id, { ...placement, publishedSubmissionId: revised.id });
    expect(app.current(id).placementSubmissionId).toBe(first.id);
    await app.apply.submit(VOLUNTEER, app.shown(id));
    expect(app.current(id).placementSubmissionId).toBe(revised.id);
  });

  it("keeps only what the form asks now", async () => {
    const app = applications();
    const id = await app.drafted();
    const held = app.current(id);
    app.saved.set(id, { ...held, answers: { ...held.answers, retired: "No longer asked" } });
    await app.apply.submit(VOLUNTEER, app.shown(id));
    expect(app.current(id).answers).toEqual(app.COMPLETE);
  });

  it("asks for what is missing, and sends nothing", async () => {
    const app = applications();
    const id = await app.drafted({ name: "Vee Olunteer" });
    const result = await app.apply.submit(VOLUNTEER, app.shown(id));
    expect(result).toEqual({
      outcome: "incomplete",
      findings: [
        { key: "experience", problem: "required" },
        { key: "availability", problem: "required" },
      ],
    });
    expect(app.current(id).status).toBe("draft");
    expect(app.current(id).submittedAt).toBeUndefined();
  });

  it("is refused once the placement is no longer published", async () => {
    const app = applications();
    const id = await app.drafted();
    await app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "unavailable",
    });
    expect(app.current(id).status).toBe("draft");
  });

  it("is refused for a Volunteer who has since joined the placement's organisation", async () => {
    const app = applications();
    const id = await app.drafted();
    // The draft was made before they became a member of the organisation.
    const member = actor(HOST.userId, "volunteer", "host_member");
    app.saved.set(id, { ...app.current(id), volunteerId: member.userId });
    await expect(app.apply.submit(member, app.shown(id))).resolves.toEqual({
      outcome: "own_placement",
    });
    expect(app.current(id).status).toBe("draft");
  });

  it("is sent once: a second send is refused, and so is one from a stale page", async () => {
    const app = applications();
    const id = await app.drafted();
    const shown = app.shown(id);
    await app.apply.submit(VOLUNTEER, shown);
    await expect(app.apply.submit(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "locked",
    });
    await expect(app.apply.submit(VOLUNTEER, shown)).resolves.toEqual({ outcome: "locked" });
  });

  it("is refused for a stale page before anything is sent", async () => {
    const app = applications();
    const id = await app.drafted();
    const stale = await app.staleDraft(id);
    await expect(app.apply.submit(VOLUNTEER, stale)).resolves.toEqual({ outcome: "stale" });
    expect(app.current(id).status).toBe("draft");
  });

  it.each(NOT_APPLICANTS)("is refused to %s", async (_, who) => {
    const app = applications();
    const id = await app.drafted();
    await expect(app.apply.submit(who, app.shown(id))).resolves.toEqual({ outcome: "denied" });
  });
});

describe("the limit on applications at once", () => {
  it("is not there unless it is set", async () => {
    const app = applications();
    await app.submittedOne();
    expect(app.current([...app.saved.keys()][0]).status).toBe("submitted");
  });

  it("refuses a send past it, and counts only those sent and open", async () => {
    const app = applications({ maxActive: 1 });
    await app.submittedOne();
    const second = await app.otherDraft();
    await expect(app.apply.submit(VOLUNTEER, app.shown(second))).resolves.toEqual({
      outcome: "limit",
    });
    expect(app.current(second).status).toBe("draft");
  });

  it("is counted under a lock on the Volunteer, so that two sends at once count each other", async () => {
    const app = applications({ maxActive: 2 });
    const id = await app.drafted();
    await app.apply.submit(VOLUNTEER, app.shown(id));
    expect(app.steps).toEqual([`lock ${VOLUNTEER.userId}`, "count"]);
  });

  it("takes no lock where there is no limit", async () => {
    const app = applications();
    await app.submittedOne();
    expect(app.steps).toEqual([]);
  });

  it("lets a send through when the others are decided", async () => {
    const app = applications({ maxActive: 1 });
    const first = await app.submittedOne();
    await app.respond.withdraw(VOLUNTEER, app.shown(first));
    const second = await app.otherDraft();
    await expect(app.apply.submit(VOLUNTEER, app.shown(second))).resolves.toMatchObject({
      outcome: "submitted",
    });
  });
});

describe("throwing a draft away", () => {
  it("removes it, and records that it was", async () => {
    const app = applications();
    const id = await app.drafted();
    await expect(app.apply.discard(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "discarded",
    });
    expect(app.saved.has(id)).toBe(false);
    expect(app.events.at(-1)).toMatchObject({
      action: "application.discarded",
      entityId: id,
      before: { status: "draft" },
    });
    // It can be started again, being gone.
    await expect(app.apply.start(VOLUNTEER, await app.publishedSlug())).resolves.toMatchObject({
      outcome: "started",
    });
  });

  it("is refused for one that has been sent, which is kept", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await expect(app.apply.discard(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "locked",
    });
    expect(app.saved.has(id)).toBe(true);
  });

  it("is refused from a stale page, and for another Volunteer's", async () => {
    const app = applications();
    const id = await app.drafted();
    const stale = await app.staleDraft(id);
    await expect(app.apply.discard(VOLUNTEER, stale)).resolves.toEqual({ outcome: "stale" });
    await expect(app.apply.discard(actor("someone", "volunteer"), app.shown(id))).resolves.toEqual({
      outcome: "none",
    });
    expect(app.saved.has(id)).toBe(true);
  });
});
