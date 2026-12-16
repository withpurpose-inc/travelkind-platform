// @vitest-environment happy-dom
// The Admin's page of fee settings.
import { beforeEach, describe, expect, it, vi } from "vitest";
import Fees from "@/app/admin/settings/fees/page";
import { feesCopy } from "@/features/fees/copy";
import { click, render, texts, tones } from "../site/render";

const actions = vi.hoisted(() => ({ setFee: vi.fn() }));
const services = vi.hoisted(() => ({ list: vi.fn(), current: vi.fn() }));
vi.mock("@/app/admin/settings/fees/actions", () => actions);
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({ getServices: () => ({ fees: services }) }));

const { admin } = feesCopy;
const setting = (id: string, changes = {}) => ({
  id,
  amountMinor: 10050,
  currency: "USD",
  daysAfterCommitment: 0,
  effectiveFrom: new Date("2030-01-02T10:00:00Z"),
  ...changes,
});
const row = (id: string, standing: string, changes = {}) => ({
  setting: setting(id, changes),
  standing,
});

beforeEach(() => {
  vi.resetAllMocks();
  services.list.mockResolvedValue({ outcome: "listed", rows: [] });
  services.current.mockResolvedValue({ outcome: "none" });
});

describe("the page of fee settings", () => {
  it("says none is set, and offers an empty form with the three currencies", async () => {
    const page = await render(await Fees());
    expect(page.textContent).toContain(admin.list.none);
    expect(page.querySelector("table")).toBeNull();
    for (const name of ["amount", "days", "effectiveFrom"]) {
      expect(page.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value).toBe("");
    }
    expect(page.querySelector('input[name="effectiveFrom"]')).toMatchObject({ type: "date" });
    const currencies = [
      ...page.querySelectorAll<HTMLInputElement>('input[name="currency"][type="radio"]'),
    ];
    expect(currencies.map(({ value }) => value)).toEqual(["USD", "GBP", "EUR"]);
    expect(currencies.some(({ checked }) => checked)).toBe(false);
  });

  it("starts a new setting from the one asked now, which is changed and not retyped", async () => {
    services.current.mockResolvedValue({
      outcome: "current",
      setting: setting("f1", { amountMinor: 9950, currency: "EUR", daysAfterCommitment: 14 }),
    });
    const page = await render(await Fees());
    const value = (name: string) =>
      page.querySelector<HTMLInputElement>(`input[name="${name}"]`)?.value;
    expect([value("amount"), value("days"), value("effectiveFrom")]).toEqual(["99.50", "14", ""]);
    expect(
      page.querySelector<HTMLInputElement>('input[name="currency"][type="radio"]:checked')?.value,
    ).toBe("EUR");
  });

  it("lists each setting with the amount, when it falls due, from when and how it stands", async () => {
    services.list.mockResolvedValue({
      outcome: "listed",
      rows: [
        row("c", "scheduled", {
          effectiveFrom: new Date("2030-06-01T00:00:00Z"),
          daysAfterCommitment: 1,
        }),
        row("b", "current", { amountMinor: 1234567, currency: "GBP", daysAfterCommitment: 14 }),
        row("a", "superseded"),
      ],
    });
    const page = await render(await Fees());
    expect(texts(page, "tbody th")).toEqual(["$100.50", "£12,345.67", "$100.50"]);
    expect(texts(page, "tbody tr td:nth-child(2)")).toEqual([
      admin.list.afterDays(1),
      admin.list.afterDays(14),
      admin.list.straightAway,
    ]);
    expect(texts(page, "tbody tr td:nth-child(3)")).toEqual([
      "1 Jun 2030",
      "2 Jan 2030",
      "2 Jan 2030",
    ]);
    expect(texts(page, "tbody tr td:nth-child(4)")).toEqual([
      admin.list.scheduled,
      admin.list.current,
      admin.list.superseded,
    ]);
    expect(tones(page)).toEqual(["progress", "positive", "neutral"]);
  });

  it("shows no history to someone it is not for", async () => {
    services.list.mockResolvedValue({ outcome: "denied" });
    services.current.mockResolvedValue({ outcome: "denied" });
    const page = await render(await Fees());
    expect(page.querySelector("table")).toBeNull();
  });
});

describe("the form that sets the fee", () => {
  const send = async (page: ParentNode) => click(page.querySelector("form button")!);

  it("says what is now the fee, and when it is still to come", async () => {
    actions.setFee.mockResolvedValue({ saved: { shown: "£99.50" } });
    let page = await render(await Fees());
    await send(page);
    expect(texts(page, '[role="status"]')).toEqual([admin.set.done("£99.50")]);
    actions.setFee.mockResolvedValue({ saved: { shown: "£99.50", from: "1 Apr 2030" } });
    page = await render(await Fees());
    await send(page);
    expect(texts(page, '[role="status"]')).toEqual([admin.set.scheduled("£99.50", "1 Apr 2030")]);
  });

  it("says what is wrong beside each field it is about, keeping what was typed", async () => {
    actions.setFee.mockResolvedValue({
      findings: [
        { key: "amount", problem: "out_of_range" },
        { key: "days", problem: "invalid" },
        { key: "currency", problem: "required" },
        { key: "effectiveFrom", problem: "past" },
      ],
      entry: { amount: "0", currency: "", days: "x", effectiveFrom: "2020-01-01" },
    });
    const page = await render(await Fees());
    await send(page);
    expect(texts(page, '[role="alert"]')).toEqual([
      admin.errors.amount.out_of_range,
      admin.errors.currency.required,
      admin.errors.days.invalid,
      admin.errors.effectiveFrom.past,
    ]);
    for (const name of ["amount", "days", "effectiveFrom"]) {
      const field = page.querySelector(`input[name="${name}"]`);
      expect(field?.getAttribute("aria-invalid")).toBe("true");
      const described = field?.getAttribute("aria-describedby") ?? "";
      expect(page.querySelector(`[id="${described.split(" ")[0]}"]`)?.getAttribute("role")).toBe(
        "alert",
      );
    }
    expect(page.querySelector<HTMLInputElement>('input[name="amount"]')?.value).toBe("0");
    expect(page.querySelector<HTMLInputElement>('input[name="days"]')?.value).toBe("x");
  });

  it("flags no field while nothing is wrong", async () => {
    const page = await render(await Fees());
    expect(page.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(page.querySelectorAll('[role="alert"]')).toHaveLength(0);
  });
});
