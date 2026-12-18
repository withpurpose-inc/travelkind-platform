// What a Host decides on an application, and what a Volunteer answers (docs/03 §3).
import { describe, expect, it } from "vitest";
import { actor, ADMIN, applications, HOST, OTHER_HOST, VOLUNTEER } from "./memory";

describe("a Host selecting", () => {
  it("selects with a message or without, stamping when and recording the move", async () => {
    const app = applications();
    const first = await app.submittedOne();
    const result = await app.decide.select(HOST, app.shown(first), "Welcome aboard");
    expect(result).toMatchObject({
      outcome: "decided",
      application: {
        status: "selected",
        decisionMessage: "Welcome aboard",
        hostDecidedAt: expect.any(Date),
      },
    });
    expect(app.events.at(-1)).toMatchObject({
      action: "application.status_changed",
      actorRole: "host_member",
      actorUserId: HOST.userId,
      before: { status: "submitted" },
      after: { status: "selected" },
    });
    const second = await app.otherSubmitted();
    const without = await app.decide.select(HOST, app.shown(second), "  ");
    expect(without).toMatchObject({ outcome: "decided", application: { status: "selected" } });
    expect(app.current(second).decisionMessage).toBeUndefined();
  });

  it("refuses a message that is too long, and decides nothing", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const result = await app.decide.select(HOST, app.shown(id), "x".repeat(4001));
    expect(result).toEqual({
      outcome: "refused",
      findings: [{ key: "message", problem: "too_long" }],
    });
    expect(app.current(id).status).toBe("submitted");
  });
});

describe("a Host not selecting", () => {
  it("needs an explanation for the Volunteer, and keeps it", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await expect(app.decide.notSelect(HOST, app.shown(id), " ")).resolves.toEqual({
      outcome: "refused",
      findings: [{ key: "message", problem: "required" }],
    });
    expect(app.current(id).status).toBe("submitted");
    const result = await app.decide.notSelect(HOST, app.shown(id), "We chose another person");
    expect(result).toMatchObject({
      outcome: "decided",
      application: { status: "not_selected", decisionMessage: "We chose another person" },
    });
  });
});

describe("who may decide, and when", () => {
  it.each([
    ["nobody signed in", undefined, "denied"],
    ["a Volunteer", VOLUNTEER, "denied"],
    ["an Admin", ADMIN, "denied"],
    ["a Host of another organisation", OTHER_HOST, "none"],
  ])("is refused to %s", async (_, who, outcome) => {
    const app = applications();
    const id = await app.submittedOne();
    await expect(app.decide.select(who, app.shown(id), "Yes")).resolves.toEqual({ outcome });
    expect(app.current(id).status).toBe("submitted");
  });

  it("is refused until the Host's organisation is active", async () => {
    const app = applications();
    const id = await app.submittedOne();
    app.deactivate();
    await expect(app.decide.select(HOST, app.shown(id), "Yes")).resolves.toEqual({
      outcome: "denied",
    });
  });

  it("finds no draft: a draft has been sent to no one", async () => {
    const app = applications();
    const id = await app.drafted();
    await expect(app.decide.select(HOST, app.shown(id), "Yes")).resolves.toEqual({
      outcome: "none",
    });
  });

  it("decides once: a second decision is refused, and so is one from a stale page", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const shown = app.shown(id);
    await app.decide.select(HOST, shown, "Yes");
    await expect(app.decide.notSelect(HOST, app.shown(id), "No")).resolves.toEqual({
      outcome: "locked",
    });
    expect(app.current(id).status).toBe("selected");
  });

  it("is refused from a stale page, when the Volunteer withdrew since", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const stale = app.shown(id);
    await app.respond.withdraw(VOLUNTEER, app.shown(id));
    await expect(app.decide.select(HOST, stale, "Yes")).resolves.toEqual({ outcome: "locked" });
  });

  it("is refused from a stale page of an application that is still open", async () => {
    const app = applications();
    const id = await app.submittedOne();
    const stale = { id, recordVersion: app.current(id).version - 1 };
    await expect(app.decide.select(HOST, stale, "Yes")).resolves.toEqual({ outcome: "stale" });
  });
});

describe("a placement that is taken down", () => {
  async function submittedAndTakenDown() {
    const app = applications();
    const id = await app.submittedOne();
    await app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));
    return { app, id };
  }

  it("cannot be offered: the Volunteer could not commit to it", async () => {
    const { app, id } = await submittedAndTakenDown();
    const told = app.messages.length;
    await expect(app.decide.select(HOST, app.shown(id), "Yes")).resolves.toEqual({
      outcome: "unavailable",
    });
    expect(app.current(id).status).toBe("submitted");
    expect(app.messages).toHaveLength(told);
  });

  it("still lets the Host say that a Volunteer was not selected", async () => {
    const { app, id } = await submittedAndTakenDown();
    const result = await app.decide.notSelect(HOST, app.shown(id), "Not this time");
    expect(result.outcome).toBe("decided");
    expect(app.current(id).status).toBe("not_selected");
  });
});

describe("a Volunteer answering an offer or withdrawing", () => {
  async function selectedOne() {
    const app = applications();
    const id = await app.submittedOne();
    await app.decide.select(HOST, app.shown(id), "Yes");
    return { app, id };
  }

  it("declines a selection, stamping when", async () => {
    const { app, id } = await selectedOne();
    const result = await app.respond.decline(VOLUNTEER, app.shown(id));
    expect(result).toMatchObject({
      outcome: "responded",
      application: { status: "declined", volunteerDecidedAt: expect.any(Date) },
    });
    expect(app.events.at(-1)).toMatchObject({
      before: { status: "selected" },
      after: { status: "declined" },
      actorRole: "volunteer",
    });
  });

  it.each([
    ["sent", false],
    ["selected", true],
  ])("withdraws one that is %s", async (_, selected) => {
    const app = applications();
    const id = await app.submittedOne();
    if (selected) await app.decide.select(HOST, app.shown(id), "Yes");
    await expect(app.respond.withdraw(VOLUNTEER, app.shown(id))).resolves.toMatchObject({
      outcome: "responded",
      application: { status: "withdrawn" },
    });
  });

  it("cannot decline what was not offered, or withdraw what is decided", async () => {
    const app = applications();
    const id = await app.submittedOne();
    await expect(app.respond.decline(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "locked",
    });
    await app.decide.notSelect(HOST, app.shown(id), "No");
    await expect(app.respond.withdraw(VOLUNTEER, app.shown(id))).resolves.toEqual({
      outcome: "locked",
    });
    expect(app.current(id).status).toBe("not_selected");
  });

  it("is refused to everyone but the Volunteer who applied", async () => {
    const { app, id } = await selectedOne();
    await expect(
      app.respond.decline(actor("someone", "volunteer"), app.shown(id)),
    ).resolves.toEqual({ outcome: "none" });
    await expect(app.respond.decline(HOST, app.shown(id))).resolves.toEqual({ outcome: "denied" });
    await expect(app.respond.decline(undefined, app.shown(id))).resolves.toEqual({
      outcome: "denied",
    });
    expect(app.current(id).status).toBe("selected");
  });

  it("is refused from a stale page", async () => {
    const { app, id } = await selectedOne();
    const stale = { id, recordVersion: app.current(id).version - 1 };
    await expect(app.respond.withdraw(VOLUNTEER, stale)).resolves.toEqual({ outcome: "stale" });
  });
});
