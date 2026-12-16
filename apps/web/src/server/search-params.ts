// What a page's address says after its "?", as core is given it, with nothing
// judged here.
import "server-only";
import { pageNumberOf, type RawCriteria } from "@travelkind/core";

type Params = Readonly<Record<string, string | ReadonlyArray<string> | undefined>>;

const NAMES = ["q", "mode", "location", "expertise", "page"] as const;

type Param = Params[string];

// A value given once: one given twice is no answer.
export const onlyValue = (given: Param): string | undefined =>
  typeof given === "string" ? given : undefined;

// The page of a list that is asked for.
export const pageAsked = (given: Param): number => pageNumberOf(onlyValue(given));

// The search's: the first value of each name that core knows.
export function rawCriteriaOf(params: Params): RawCriteria {
  return Object.fromEntries(
    NAMES.flatMap((name) => {
      const given = params[name];
      const first = typeof given === "string" ? given : given?.[0];
      return first === undefined ? [] : [[name, first]];
    }),
  );
}
