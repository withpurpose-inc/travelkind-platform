// What an amount of money is, here and nowhere else: the currencies TravelKind
// takes, the most it asks, and how an amount is read and shown (docs/02, ADR-05).
// Payment, its adapters, the receipt and the refund import this, never a list of
// their own.
export const CURRENCIES = ["USD", "GBP", "EUR"] as const;

export type Currency = (typeof CURRENCIES)[number];

export const isCurrency = (value: string): value is Currency =>
  (CURRENCIES as ReadonlyArray<string>).includes(value);

// Each of the three has hundredths, so an amount is kept as a whole number of them.
export const MINOR_PER_MAJOR = 100;
export const MAX_MAJOR_UNITS = 100_000;
export const MAX_MINOR_UNITS = MAX_MAJOR_UNITS * MINOR_PER_MAJOR;

const TYPED_AMOUNT = /^(\d{1,9})(?:\.(\d{1,2}))?$/;

// What was typed as an amount, as hundredths: nothing when it isn't a number of
// whole units and at most two decimals, or is more than a fee may be. Zero is
// read: whether it is allowed is the fee's to say.
export function minorUnitsOf(typed: string): number | undefined {
  const found = TYPED_AMOUNT.exec(typed.trim());
  if (!found) return undefined;
  const [, whole, hundredths = ""] = found;
  const minor = Number(whole) * MINOR_PER_MAJOR + Number(hundredths.padEnd(2, "0"));
  return minor <= MAX_MINOR_UNITS ? minor : undefined;
}

// An amount as a person reads it: the symbol of its currency, thousands set off,
// and two decimals always (so that 100 is shown as 100.00 and never as 100).
export const formatAmount = (minor: number, currency: Currency): string =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(minor / MINOR_PER_MAJOR);

// An amount as it goes into a form field: what minorUnitsOf reads back.
export const typedAmountOf = (minor: number): string => (minor / MINOR_PER_MAJOR).toFixed(2);
