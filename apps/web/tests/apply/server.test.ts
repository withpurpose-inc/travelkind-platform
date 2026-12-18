// What the application forms do, what a page of applying is given, and how the
// one asking stands to applying.
import { cache, guard } from "../server-action-mocks";
import { visitor } from "../visitor-mock";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { formWith as sentForm } from "../form-data";
import {
  discardApplication,
  saveApplication,
  startApplication,
  submitApplication,
} from "@/features/apply/actions";
import { applyCopy } from "@/features/apply/copy";
import { FORM_CONTROL, SENT_BY } from "@/features/forms/state";
import { applyingFor } from "@/server/applying";

const services = vi.hoisted(() => ({
  app: { url: "https://travelkind.test" },
  applications: {
    apply: { start: vi.fn(), save: vi.fn(), submit: vi.fn(), discard: vi.fn() },
    standing: vi.fn(),
  },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));

const { apply } = services.applications;
const actor = { userId: "volunteer" };
const AT = "/placements/records-7/apply";
const sent = (more: Record<string, string> = {}) =>
  sentForm({
    [FORM_CONTROL.section]: "application",
    [FORM_CONTROL.formVersion]: "1",
    [FORM_CONTROL.recordVersion]: "4",
    experience: "Years",
    ...more,
  });
const save = (more?: Record<string, string>) =>
  saveApplication("records-7", "app-1", {}, sent(more));
const submit = () => submitApplication("records-7", "app-1", {}, sent());

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(actor);
});

describe("every application form", () => {
  it.each([
    ["start", () => startApplication("records-7")],
    ["save", () => save()],
    ["submit", submit],
    ["discard", () => discardApplication("records-7", "app-1", sent())],
  ])("asks nothing of core for one who is turned away: %s", async (use, act) => {
    guard.requireRole.mockRejectedValue(new Error("turned away"));
    await expect(act()).rejects.toThrow("turned away");
    expect(guard.requireRole).toHaveBeenCalledWith("volunteer", AT);
    expect(apply[use as keyof typeof apply]).not.toHaveBeenCalled();
  });
});

describe("starting", () => {
  it.each(["started", "exists", "stale", "unavailable", "own_placement"])(
    "shows the page afresh, which says where they stand: %s",
    async (outcome) => {
      apply.start.mockResolvedValue({ outcome });
      await startApplication("records-7");
      expect(apply.start).toHaveBeenCalledWith(actor, "records-7");
      expect(cache.refresh).toHaveBeenCalledOnce();
    },
  );

  it("is no page for one core denies", async () => {
    apply.start.mockResolvedValue({ outcome: "denied" });
    await expect(startApplication("records-7")).rejects.toThrow("no such page");
  });
});

describe("saving a draft", () => {
  beforeEach(() => apply.save.mockResolvedValue({ outcome: "saved" }));

  it("hands core the record as shown, what was typed and the question shown", async () => {
    await expect(save({ [FORM_CONTROL.asked]: "Why records?" })).resolves.toEqual({ saved: true });
    expect(apply.save).toHaveBeenCalledWith(
      actor,
      { id: "app-1", recordVersion: 4 },
      expect.objectContaining({ question: "Why records?", entries: { experience: "Years" } }),
    );
    await save();
    expect(apply.save.mock.lastCall![2].question).toBeUndefined();
  });

  it("goes on to the review only when the button that goes on sent it", async () => {
    await expect(save({ [FORM_CONTROL.next]: SENT_BY.save })).resolves.toEqual({ saved: true });
    await expect(save({ [FORM_CONTROL.next]: SENT_BY.onward })).rejects.toThrow(
      `redirected to ${AT}/review`,
    );
  });

  it("stays, with what is wrong, when refused", async () => {
    apply.save.mockResolvedValue({
      outcome: "refused",
      findings: [{ key: "experience", problem: "too_long" }],
    });
    await expect(save({ [FORM_CONTROL.next]: SENT_BY.onward })).resolves.toMatchObject({
      problems: { experience: "too_long" },
    });
  });

  it.each([
    ["question_changed", applyCopy.editor.notSaved, 1],
    ["unavailable", applyCopy.editor.unavailable, 0],
  ])("says why nothing was kept, and keeps what was typed: %s", async (outcome, words, shown) => {
    apply.save.mockResolvedValue({ outcome });
    await expect(save({ [FORM_CONTROL.next]: SENT_BY.onward })).resolves.toEqual({
      refusal: words,
      entries: { experience: "Years" },
    });
    expect(cache.refresh).toHaveBeenCalledTimes(shown);
  });

  it("is no page for an application that is not theirs", async () => {
    apply.save.mockResolvedValue({ outcome: "none" });
    await expect(save()).rejects.toThrow("no such page");
  });
});

describe("sending", () => {
  it.each(["submitted", "locked"])("goes to the application's page: %s", async (outcome) => {
    apply.submit.mockResolvedValue({ outcome });
    await expect(submit()).rejects.toThrow(`redirected to ${AT}`);
    expect(apply.submit).toHaveBeenCalledWith(
      actor,
      { id: "app-1", recordVersion: 4 },
      expect.anything(),
    );
  });

  it("says where each message of it leads: the Volunteer to the application", async () => {
    apply.submit.mockResolvedValue({ outcome: "submitted" });
    await expect(submit()).rejects.toThrow("redirected");
    expect(apply.submit.mock.lastCall![2]).toEqual({
      volunteer: "https://travelkind.test/volunteer/applications/app-1",
      host_member: "https://travelkind.test/host/applications/app-1",
      admin: "https://travelkind.test/admin/applications/app-1",
    });
  });

  it.each(["incomplete", "stale", "question_changed", "own_placement", "limit"])(
    "says why it was not sent, over the page shown afresh: %s",
    async (outcome) => {
      apply.submit.mockResolvedValue({ outcome });
      await expect(submit()).resolves.toEqual({ problem: outcome });
      expect(applyCopy.review.problems).toHaveProperty(outcome);
      expect(cache.refresh).toHaveBeenCalledOnce();
    },
  );

  it("says why over the page as it is, once the placement is taken down", async () => {
    apply.submit.mockResolvedValue({ outcome: "unavailable" });
    await expect(submit()).resolves.toEqual({ problem: "unavailable" });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it.each(["none", "denied"])("is no page where there is nothing to send: %s", async (outcome) => {
    apply.submit.mockResolvedValue({ outcome });
    await expect(submit()).rejects.toThrow("no such page");
  });

  it("treats a form that names no version as shown of none", async () => {
    apply.submit.mockResolvedValue({ outcome: "stale" });
    await submitApplication("records-7", "app-1", {}, sentForm({}));
    expect(apply.submit.mock.lastCall![1]).toEqual({ id: "app-1", recordVersion: 0 });
  });
});

describe("throwing a draft away", () => {
  const discard = () => discardApplication("records-7", "app-1", sent());

  it.each([
    ["discarded", "/placements/records-7"],
    ["stale", AT],
    ["locked", AT],
    ["none", AT],
  ])("goes where there is something to see: %s", async (outcome, to) => {
    apply.discard.mockResolvedValue({ outcome });
    await expect(discard()).rejects.toThrow(new RegExp(`redirected to ${to}$`));
    expect(apply.discard).toHaveBeenCalledWith(actor, { id: "app-1", recordVersion: 4 });
  });

  it("is no page for one core denies", async () => {
    apply.discard.mockResolvedValue({ outcome: "denied" });
    await expect(discard()).rejects.toThrow("no such page");
  });
});

describe("how the one asking stands to applying", () => {
  const { standing } = services.applications;
  const signedIn = () => visitor.currentVisitor.mockResolvedValue({ status: "signed-in" });

  it("is a visitor where signed out, with nothing asked of core", async () => {
    visitor.currentVisitor.mockResolvedValue({ status: "signed-out" });
    await expect(applyingFor("records-7")).resolves.toEqual({ as: "visitor" });
    expect(standing).not.toHaveBeenCalled();
  });

  it("is nothing for someone signed in who is no Volunteer", async () => {
    signedIn();
    await expect(applyingFor("records-7")).resolves.toBeUndefined();
    expect(standing).not.toHaveBeenCalled();
  });

  it.each([
    [{ outcome: "open" }, { as: "volunteer", status: undefined }],
    [
      { outcome: "open", application: { status: "draft" } },
      { as: "volunteer", status: "draft" },
    ],
    [{ outcome: "own_placement" }, undefined],
    [{ outcome: "unavailable" }, undefined],
  ])("is what core says of a Volunteer: %o", async (result, applying) => {
    signedIn();
    guard.actorWith.mockResolvedValue(actor);
    standing.mockResolvedValue(result);
    await expect(applyingFor("records-7")).resolves.toEqual(applying);
    expect(standing).toHaveBeenCalledWith(actor, "records-7");
  });
});
