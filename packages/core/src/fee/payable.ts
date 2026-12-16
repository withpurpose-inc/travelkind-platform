// Whether a fee can be paid yet: the one rule, for the pay page, the checkout and
// the notice that a fee is due.
import type { FeeQuote } from "./model";

export const isPayable = ({ dueAt }: Pick<FeeQuote, "dueAt">, now: Date): boolean => dueAt <= now;
