// Fee settings kept in memory, and the use cases over them. The clock is set, so
// that "now" and "tomorrow" mean the same in every test.
import { manageFees, type FeeQuote, type FeeRepository, type FeeSetting } from "../../src";
import { inMemory } from "../organisation/memory";

export const NOW = new Date("2030-03-10T12:00:00Z");

export const setting = (changes: Partial<FeeSetting> = {}): FeeSetting => ({
  id: "f1",
  amountMinor: 10000,
  currency: "USD",
  daysAfterCommitment: 0,
  effectiveFrom: new Date("2030-01-01T00:00:00Z"),
  createdBy: "admin-1",
  createdAt: new Date("2030-01-01T00:00:00Z"),
  ...changes,
});

// The repository alone, for the tests of what asks the fee for a quote.
export function feeRepository(...held: FeeSetting[]) {
  const saved = [...held];
  const quotes: FeeQuote[] = [];
  const fees: FeeRepository = {
    async add(_, draft) {
      const made = setting({ id: `f${saved.length + 1}`, ...draft, createdAt: NOW });
      saved.push(made);
      return made;
    },
    async current(_, at) {
      return [...saved]
        .reverse()
        .filter(({ effectiveFrom }) => effectiveFrom <= at)
        .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0];
    },
    async addQuote(_, draft) {
      if (quotes.some(({ applicationId }) => applicationId === draft.applicationId))
        return undefined;
      const made = { ...draft, id: `q${quotes.length + 1}`, createdAt: NOW };
      quotes.push(made);
      return made;
    },
    async quoteOf(_, applicationId) {
      return quotes.find((one) => one.applicationId === applicationId);
    },
    async list() {
      return [...saved]
        .reverse()
        .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());
    },
  };
  return { fees, saved, quotes };
}

export function feeSettings(...held: FeeSetting[]) {
  const { fees, saved, quotes } = feeRepository(...held);
  const memory = inMemory();
  return { ...memory, saved, quotes, ...manageFees({ ...memory, fees, now: () => NOW }) };
}
