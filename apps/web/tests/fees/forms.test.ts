// What the fee form does when it is sent.
import { cache, guard } from "../server-action-mocks";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { submitFee } from "@/server/fee-forms";
import { formWith } from "../form-data";

const fees = vi.hoisted(() => ({ set: vi.fn() }));
vi.mock("@/server/services", () => ({ getServices: () => ({ fees }) }));

const ADMIN = { userId: "a1", roles: ["admin"], emailVerified: true };
const typed = { amount: "99.50", currency: "GBP", days: "14", effectiveFrom: "" };
const setting = (changes = {}) => ({
  amountMinor: 9950,
  currency: "GBP",
  effectiveFrom: new Date("2030-03-10T00:00:00Z"),
  ...changes,
});

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue(ADMIN);
});

describe("the form that sets the fee", () => {
  it("asks as the Admin signed in, with what was typed, and says what is now the fee", async () => {
    fees.set.mockResolvedValue({ outcome: "set", setting: setting(), scheduled: false });
    await expect(submitFee(formWith(typed))).resolves.toEqual({
      saved: { shown: "£99.50", from: undefined },
    });
    expect(guard.requireRole).toHaveBeenCalledWith("admin", "/admin/settings/fees");
    expect(fees.set).toHaveBeenCalledWith(ADMIN, typed);
    expect(cache.refresh).toHaveBeenCalledOnce();
  });

  it("says from when, when the fee is still to come", async () => {
    const later = setting({ effectiveFrom: new Date("2030-04-01T00:00:00Z") });
    fees.set.mockResolvedValue({ outcome: "set", setting: later, scheduled: true });
    await expect(submitFee(formWith({ ...typed, effectiveFrom: "2030-04-01" }))).resolves.toEqual({
      saved: { shown: "£99.50", from: "1 Apr 2030" },
    });
  });

  it("says what is wrong, with what was typed, and changes nothing shown", async () => {
    const findings = [{ key: "amount", problem: "invalid" }];
    fees.set.mockResolvedValue({ outcome: "refused", findings });
    await expect(submitFee(formWith({ ...typed, amount: "x" }))).resolves.toEqual({
      findings,
      entry: { ...typed, amount: "x" },
    });
    expect(cache.refresh).not.toHaveBeenCalled();
  });

  it("is no page to someone who may not, whatever the guard let by", async () => {
    fees.set.mockResolvedValue({ outcome: "denied" });
    await expect(submitFee(formWith(typed))).rejects.toThrow("no such page");
  });

  it.each([
    ["the one picked, after the empty value the group sends first", ["", "GBP"], "GBP"],
    ["nothing, when nothing was picked", [""], ""],
  ])("reads %s", async (_, sent, currency) => {
    fees.set.mockResolvedValue({ outcome: "refused", findings: [] });
    const form = formWith({ amount: "1", days: "0" });
    for (const value of sent) form.append("currency", value);
    await submitFee(form);
    expect(fees.set).toHaveBeenCalledWith(ADMIN, expect.objectContaining({ currency }));
  });

  it("sends nothing but blanks for a form that holds nothing", async () => {
    fees.set.mockResolvedValue({ outcome: "refused", findings: [] });
    await submitFee(formWith({}));
    expect(fees.set).toHaveBeenCalledWith(ADMIN, {
      amount: "",
      currency: "",
      days: "",
      effectiveFrom: "",
    });
  });
});
