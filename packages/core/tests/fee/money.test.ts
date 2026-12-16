// Amounts of money: which are read, which are shown how, and the one list of
// currencies (docs/02, ADR-05).
import { describe, expect, it } from "vitest";
import {
  CURRENCIES,
  formatAmount,
  isCurrency,
  MAX_MINOR_UNITS,
  minorUnitsOf,
  typedAmountOf,
} from "../../src";

describe("reading an amount", () => {
  it.each([
    ["100", 10000],
    ["100.5", 10050],
    ["100.50", 10050],
    ["0.01", 1],
    ["0", 0],
    [" 25 ", 2500],
    ["100000", MAX_MINOR_UNITS],
    ["100000.00", MAX_MINOR_UNITS],
  ])("reads %j as %i hundredths", (typed, minor) => {
    expect(minorUnitsOf(typed)).toBe(minor);
  });

  it.each(["", "abc", "-5", "1.234", "1,000", "1e3", ".5", "5.", "100000.01", "100001", "$5"])(
    "reads nothing from %j",
    (typed) => {
      expect(minorUnitsOf(typed)).toBeUndefined();
    },
  );

  it("gives back what was typed, as a form field shows it", () => {
    expect(typedAmountOf(10050)).toBe("100.50");
    expect(minorUnitsOf(typedAmountOf(12345))).toBe(12345);
  });
});

describe("showing an amount", () => {
  it.each([
    [10000, "USD", "$100.00"],
    [10050, "GBP", "£100.50"],
    [1234567, "EUR", "€12,345.67"],
    [1, "USD", "$0.01"],
  ] as const)("shows %i %s as %s", (minor, currency, shown) => {
    expect(formatAmount(minor, currency)).toBe(shown);
  });
});

describe("the currencies", () => {
  it("are the three TravelKind takes", () => {
    expect(CURRENCIES).toEqual(["USD", "GBP", "EUR"]);
  });

  it.each(["USD", "GBP", "EUR"])("allows %s", (code) => {
    expect(isCurrency(code)).toBe(true);
  });

  it.each(["usd", "JPY", "", "US"])("does not allow %j", (code) => {
    expect(isCurrency(code)).toBe(false);
  });
});
