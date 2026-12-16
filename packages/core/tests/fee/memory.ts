// Fee settings kept in memory, and the use cases over them. The clock is set, so
// that "now" and "tomorrow" mean the same in every test.
import { manageFees, type FeeRepository, type FeeSetting } from "../../src";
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

export function feeSettings(...held: FeeSetting[]) {
  const saved = [...held];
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
    async list() {
      return [...saved]
        .reverse()
        .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());
    },
  };
  const memory = inMemory();
  return { ...memory, saved, ...manageFees({ ...memory, fees, now: () => NOW }) };
}
