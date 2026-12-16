// What is quoted when a Volunteer commits, and whether it can be paid yet.
import { describe, expect, it } from "vitest";
import { dueAtFor, feeQuotes, isPayable, offerOf, StaleWriteError } from "../../src";
import { feeRepository, NOW, setting } from "./memory";

const context = {} as never;
const DAY = 24 * 60 * 60 * 1000;

describe("when a fee falls due", () => {
  it.each([0, 1, 14, 365])("is %i days after the moment of commitment", (days) => {
    expect(dueAtFor(NOW, days).getTime() - NOW.getTime()).toBe(days * DAY);
  });
});

describe("whether a fee can be paid", () => {
  const quote = { dueAt: new Date("2030-03-20T00:00:00Z") };
  it.each([
    ["before it is due", new Date("2030-03-19T23:59:59.999Z"), false],
    ["at the moment it is due", new Date("2030-03-20T00:00:00Z"), true],
    ["after it is due", new Date("2030-03-21T00:00:00Z"), true],
  ])("is decided %s", (_, now, payable) => {
    expect(isPayable(quote, now)).toBe(payable);
  });
});

describe("the offer", () => {
  it("is the fee asked now, and nothing before one has been set", async () => {
    const { fees } = feeRepository(
      setting({ id: "f9", amountMinor: 5000, daysAfterCommitment: 2 }),
    );
    const quotes = feeQuotes({ fees });
    await expect(quotes.offer(context, NOW)).resolves.toEqual({
      feeSettingId: "f9",
      amountMinor: 5000,
      currency: "USD",
      daysAfterCommitment: 2,
    });
    const none = feeQuotes({ fees: feeRepository().fees });
    await expect(none.offer(context, NOW)).resolves.toBeUndefined();
    expect(offerOf(setting())).toMatchObject({ feeSettingId: "f1" });
  });
});

describe("issuing a quote", () => {
  const issue = (quotes: ReturnType<typeof feeQuotes>, shown = "f1", applicationId = "a1") =>
    quotes.issue(context, { applicationId, shownFeeSettingId: shown, at: NOW });

  it("quotes the setting that was shown, once for an application", async () => {
    const { fees, quotes: kept } = feeRepository(setting({ daysAfterCommitment: 7 }));
    const quotes = feeQuotes({ fees });
    const issued = await issue(quotes);
    expect(issued).toMatchObject({
      outcome: "issued",
      quote: {
        applicationId: "a1",
        feeSettingId: "f1",
        amountMinor: 10000,
        dueAt: dueAtFor(NOW, 7),
      },
    });
    await expect(issue(quotes)).rejects.toBeInstanceOf(StaleWriteError);
    expect(kept).toHaveLength(1);
    await expect(quotes.quoteOf(context, "a1")).resolves.toEqual(kept[0]);
    await expect(quotes.quoteOf(context, "a2")).resolves.toBeUndefined();
  });

  it("is none while none is set, and changed while another is current", async () => {
    await expect(issue(feeQuotes({ fees: feeRepository().fees }))).resolves.toEqual({
      outcome: "none_set",
    });
    const quotes = feeQuotes({ fees: feeRepository(setting({ id: "f2" })).fees });
    await expect(issue(quotes, "f1")).resolves.toMatchObject({
      outcome: "changed",
      offer: { feeSettingId: "f2" },
    });
  });
});
