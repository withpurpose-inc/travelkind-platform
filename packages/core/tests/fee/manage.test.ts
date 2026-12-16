// Setting the fee, and reading what was set (docs/03 §3).
import { describe, expect, it } from "vitest";
import type { FeeEntry } from "../../src";
import { ADMIN, NOT_ADMINS } from "../organisation/memory";
import { feeSettings, NOW, setting } from "./memory";

const entry: FeeEntry = { amount: "100", currency: "USD", days: "0", effectiveFrom: "" };

describe("setting the fee", () => {
  it("saves it in hundredths, from now, by the Admin, and records it", async () => {
    const { set, saved, events } = feeSettings();
    const result = await set(ADMIN, { ...entry, amount: "99.50", currency: "GBP", days: "14" });
    expect(result).toMatchObject({
      outcome: "set",
      scheduled: false,
      setting: {
        amountMinor: 9950,
        currency: "GBP",
        daysAfterCommitment: 14,
        effectiveFrom: NOW,
        createdBy: ADMIN.userId,
      },
    });
    expect(saved).toHaveLength(1);
    expect(events).toEqual([
      expect.objectContaining({
        actorRole: "admin",
        actorUserId: ADMIN.userId,
        action: "fee.setting_created",
        entityType: "fee_setting",
        after: {
          amountMinor: 9950,
          currency: "GBP",
          daysAfterCommitment: 14,
          effectiveFrom: NOW.toISOString(),
        },
      }),
    ]);
  });

  it("adds to the settings and changes none of them", async () => {
    const { set, saved } = feeSettings(setting());
    await set(ADMIN, { ...entry, amount: "120" });
    expect(saved[0]).toEqual(setting());
    expect(saved).toHaveLength(2);
  });

  it.each([
    ["today, from now", "2030-03-10", NOW, false],
    ["a later day, from its start", "2030-03-11", new Date("2030-03-11T00:00:00Z"), true],
  ])("takes effect %s", async (_, effectiveFrom, from, scheduled) => {
    const { set } = feeSettings();
    const result = await set(ADMIN, { ...entry, effectiveFrom });
    expect(result).toMatchObject({ outcome: "set", scheduled, setting: { effectiveFrom: from } });
  });

  it.each([
    [{ amount: "" }, "amount", "required"],
    [{ amount: "ten" }, "amount", "invalid"],
    [{ amount: "1.234" }, "amount", "invalid"],
    [{ amount: "-1" }, "amount", "invalid"],
    [{ amount: "0" }, "amount", "out_of_range"],
    [{ amount: "100000.01" }, "amount", "out_of_range"],
    [{ currency: "" }, "currency", "required"],
    [{ currency: "JPY" }, "currency", "invalid"],
    [{ days: "" }, "days", "required"],
    [{ days: "2.5" }, "days", "invalid"],
    [{ days: "-1" }, "days", "invalid"],
    [{ days: "366" }, "days", "out_of_range"],
    [{ effectiveFrom: "soon" }, "effectiveFrom", "invalid"],
    [{ effectiveFrom: "2030-02-30" }, "effectiveFrom", "invalid"],
    [{ effectiveFrom: "2030-03-09" }, "effectiveFrom", "past"],
  ] as const)("refuses %j and saves nothing", async (changes, key, problem) => {
    const { set, saved, events } = feeSettings();
    await expect(set(ADMIN, { ...entry, ...changes })).resolves.toEqual({
      outcome: "refused",
      findings: [{ key, problem }],
    });
    expect(saved).toHaveLength(0);
    expect(events).toHaveLength(0);
  });

  it.each([
    ["100000", 10_000_000],
    ["0.01", 1],
  ])("accepts the limit %s, and a days of 365 and of 0", async (amount, minor) => {
    const { set } = feeSettings();
    await expect(set(ADMIN, { ...entry, amount, days: "365" })).resolves.toMatchObject({
      setting: { amountMinor: minor, daysAfterCommitment: 365 },
    });
    await expect(set(ADMIN, { ...entry, amount, days: "0" })).resolves.toMatchObject({
      setting: { daysAfterCommitment: 0 },
    });
  });

  it("says everything that is wrong at once", async () => {
    const { set } = feeSettings();
    const result = await set(ADMIN, { amount: "", currency: "", days: "", effectiveFrom: "x" });
    expect(result).toMatchObject({
      findings: [{ key: "amount" }, { key: "currency" }, { key: "days" }, { key: "effectiveFrom" }],
    });
  });
});

describe("who may set or read the fee", () => {
  it.each(NOT_ADMINS)("is refused to %s", async (_, who) => {
    const { set, list, current, saved } = feeSettings(setting());
    await expect(set(who, entry)).resolves.toEqual({ outcome: "denied" });
    await expect(list(who)).resolves.toEqual({ outcome: "denied" });
    await expect(current(who)).resolves.toEqual({ outcome: "denied" });
    expect(saved).toHaveLength(1);
  });
});

describe("what is current", () => {
  it("is none until a fee has been set", async () => {
    const { current, list } = feeSettings();
    await expect(current(ADMIN)).resolves.toEqual({ outcome: "none" });
    await expect(list(ADMIN)).resolves.toEqual({ outcome: "listed", rows: [] });
  });

  it("is the latest to have taken effect, and a later one is only scheduled", async () => {
    const early = setting({ id: "f1", effectiveFrom: new Date("2030-01-01T00:00:00Z") });
    const latest = setting({ id: "f2", effectiveFrom: new Date("2030-03-01T00:00:00Z") });
    const later = setting({ id: "f3", effectiveFrom: new Date("2030-04-01T00:00:00Z") });
    const { current, list } = feeSettings(early, latest, later);
    await expect(current(ADMIN)).resolves.toMatchObject({ setting: { id: "f2" } });
    const listed = await list(ADMIN);
    expect(listed).toMatchObject({ outcome: "listed" });
    const rows = listed.outcome === "listed" ? listed.rows : [];
    expect(rows.map(({ setting: { id }, standing }) => [id, standing])).toEqual([
      ["f3", "scheduled"],
      ["f2", "current"],
      ["f1", "superseded"],
    ]);
  });

  it("is not a fee set for later, while there is nothing earlier", async () => {
    const { current, list } = feeSettings(
      setting({ effectiveFrom: new Date("2030-04-01T00:00:00Z") }),
    );
    await expect(current(ADMIN)).resolves.toEqual({ outcome: "none" });
    expect(await list(ADMIN)).toMatchObject({ rows: [{ standing: "scheduled" }] });
  });

  it("changes as soon as the new one is set from now", async () => {
    const { set, current } = feeSettings(setting());
    await set(ADMIN, { ...entry, amount: "250" });
    await expect(current(ADMIN)).resolves.toMatchObject({ setting: { amountMinor: 25000 } });
  });
});
