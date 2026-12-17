// A Volunteer committing, and the fee that is quoted then (docs/03 §3).
import { describe, expect, it } from "vitest";
import { dueAtFor, isPayable } from "../../src";
import { setting } from "../fee/memory";
import { actor, ADMIN, applications, HOST, NOT_APPLICANTS, VOLUNTEER } from "./memory";

const DAY = 24 * 60 * 60 * 1000;

describe("committing", () => {
  it("commits a selected application, quoting the fee asked now, and tells of it", async () => {
    const app = applications({ settings: [setting({ amountMinor: 12500, currency: "GBP" })] });
    const id = await app.selectedOne();
    const result = await app.commit.commit(VOLUNTEER, app.shown(id), app.feeSettingShown());
    expect(result).toMatchObject({
      outcome: "committed",
      application: { status: "committed", volunteerDecidedAt: expect.any(Date) },
      quote: { applicationId: id, feeSettingId: "f1", amountMinor: 12500, currency: "GBP" },
    });
    expect(app.current(id).status).toBe("committed");
    expect(app.fees.quotes).toHaveLength(1);
    // Due at once: the Volunteer, the Host and each Admin are told.
    expect(app.messagesOf("application.committed")).toHaveLength(4);
    expect(app.events.at(-1)).toMatchObject({
      action: "application.status_changed",
      actorRole: "volunteer",
      before: { status: "selected" },
      after: { status: "committed" },
    });
  });

  it("falls due straight away when the setting says 0 days, and later when it says more", async () => {
    const straight = applications({ settings: [setting({ daysAfterCommitment: 0 })] });
    const a = await straight.selectedOne();
    const now = await straight.commit.commit(VOLUNTEER, straight.shown(a), "f1");
    expect(now).toMatchObject({ outcome: "committed" });
    const quoted = straight.fees.quotes[0];
    expect(quoted.dueAt).toEqual(straight.current(a).volunteerDecidedAt);
    expect(isPayable(quoted, quoted.dueAt)).toBe(true);

    const later = applications({ settings: [setting({ daysAfterCommitment: 14 })] });
    const b = await later.selectedOne();
    await later.commit.commit(VOLUNTEER, later.shown(b), "f1");
    const due = later.fees.quotes[0].dueAt;
    expect(due).toEqual(dueAtFor(later.current(b).volunteerDecidedAt!, 14));
    expect(due.getTime() - later.current(b).volunteerDecidedAt!.getTime()).toBe(14 * DAY);
    expect(isPayable(later.fees.quotes[0], new Date(due.getTime() - 1))).toBe(false);
  });

  it("keeps the quote as it was whatever is set afterwards", async () => {
    const app = applications({ settings: [setting({ amountMinor: 10000 })] });
    const id = await app.selectedOne();
    await app.commit.commit(VOLUNTEER, app.shown(id), "f1");
    const quoted = { ...app.fees.quotes[0] };
    await app.fees.fees.add({} as never, {
      amountMinor: 99999,
      currency: "EUR",
      daysAfterCommitment: 90,
      effectiveFrom: new Date("2030-01-15T00:00:00Z"),
      createdBy: "admin-1",
    });
    expect(
      await app.fees.fees.current({} as never, new Date("2030-03-01T00:00:00Z")),
    ).toMatchObject({ amountMinor: 99999 });
    expect(app.fees.quotes[0]).toEqual(quoted);
    expect(await app.fees.fees.quoteOf({} as never, id)).toEqual(quoted);
  });

  it("is refused, and quotes nothing, when the fee is not the one that was shown", async () => {
    const app = applications({ settings: [setting()] });
    const id = await app.selectedOne();
    const shown = app.shown(id);
    // An Admin sets another from now while the Volunteer reads.
    await app.fees.fees.add({} as never, {
      amountMinor: 15000,
      currency: "USD",
      daysAfterCommitment: 3,
      effectiveFrom: new Date("2030-01-20T00:00:00Z"),
      createdBy: "admin-1",
    });
    const result = await app.commit.commit(VOLUNTEER, shown, "f1");
    expect(result).toEqual({
      outcome: "fee_changed",
      offer: { feeSettingId: "f2", amountMinor: 15000, currency: "USD", daysAfterCommitment: 3 },
    });
    expect(app.current(id).status).toBe("selected");
    expect(app.fees.quotes).toHaveLength(0);
    expect(app.messagesOf("application.committed")).toHaveLength(0);
    // Shown the new fee, they can commit to it.
    const again = await app.commit.commit(VOLUNTEER, app.shown(id), "f2");
    expect(again).toMatchObject({ outcome: "committed", quote: { amountMinor: 15000 } });
  });

  it.each([
    ["none has been set", []],
    [
      "the only one is for a later day",
      [setting({ effectiveFrom: new Date("2030-06-01T00:00:00Z") })],
    ],
  ])("is refused, with nothing changed, when %s", async (_, settings) => {
    const app = applications({ settings });
    const id = await app.selectedOne();
    await expect(app.commit.commit(VOLUNTEER, app.shown(id), "f1")).resolves.toEqual({
      outcome: "no_fee",
    });
    expect(app.current(id).status).toBe("selected");
    expect(app.fees.quotes).toHaveLength(0);
    expect(app.messagesOf("application.committed")).toHaveLength(0);
  });

  it("makes one quote when committed twice, the second being refused", async () => {
    const app = applications();
    const id = await app.selectedOne();
    await app.commit.commit(VOLUNTEER, app.shown(id), "f1");
    await expect(app.commit.commit(VOLUNTEER, app.shown(id), "f1")).resolves.toEqual({
      outcome: "locked",
    });
    expect(app.fees.quotes).toHaveLength(1);
    expect(app.messagesOf("application.committed")).toHaveLength(4);
  });

  it("makes no quote when the Volunteer declines", async () => {
    const app = applications();
    const id = await app.selectedOne();
    await app.respond.decline(VOLUNTEER, app.shown(id));
    expect(app.current(id).status).toBe("declined");
    expect(app.fees.quotes).toHaveLength(0);
    await expect(app.commit.commit(VOLUNTEER, app.shown(id), "f1")).resolves.toEqual({
      outcome: "locked",
    });
  });

  it("is refused from a page that is out of date, before anything is quoted", async () => {
    const app = applications();
    const id = await app.selectedOne();
    const stale = { id, recordVersion: app.current(id).version - 1 };
    await expect(app.commit.commit(VOLUNTEER, stale, "f1")).resolves.toEqual({ outcome: "stale" });
    expect(app.fees.quotes).toHaveLength(0);
  });

  it.each(["draft", "submitted"] as const)(
    "is refused while the application is %s",
    async (status) => {
      const app = applications();
      const id = status === "draft" ? await app.drafted() : await app.submittedOne();
      await expect(app.commit.commit(VOLUNTEER, app.shown(id), "f1")).resolves.toEqual({
        outcome: "locked",
      });
      expect(app.fees.quotes).toHaveLength(0);
    },
  );

  it("is refused to another Volunteer, as for an application that is not there", async () => {
    const app = applications();
    const id = await app.selectedOne();
    await expect(
      app.commit.commit(actor("someone", "volunteer"), app.shown(id), "f1"),
    ).resolves.toEqual({ outcome: "none" });
    expect(app.fees.quotes).toHaveLength(0);
  });

  it.each([...NOT_APPLICANTS, ["a Host who is no Volunteer", HOST]] as const)(
    "is refused to %s",
    async (_, who) => {
      const app = applications();
      const id = await app.selectedOne();
      await expect(app.commit.commit(who, app.shown(id), "f1")).resolves.toEqual({
        outcome: "denied",
      });
      expect(app.current(id).status).toBe("selected");
    },
  );

  it("commits to nothing once the placement is taken down, and quotes nothing", async () => {
    const app = applications();
    const id = await app.selectedOne();
    const shown = app.shown(id);
    await app.review.archive(ADMIN, app.placementShown(await app.publishedPlacement()));
    const result = await app.commit.commit(VOLUNTEER, shown, app.feeSettingShown());
    expect(result).toEqual({ outcome: "unavailable" });
    expect(app.current(id).status).toBe("selected");
    expect(app.fees.quotes).toHaveLength(0);
    expect(app.messagesOf("application.committed")).toEqual([]);
  });
});
