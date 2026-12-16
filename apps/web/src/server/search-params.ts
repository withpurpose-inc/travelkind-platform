// What the address of the search says, as core is given it: the first value of
// each name that core knows, and nothing judged here.
import "server-only";
import type { RawCriteria } from "@travelkind/core";

type Params = Readonly<Record<string, string | ReadonlyArray<string> | undefined>>;

const NAMES = ["q", "mode", "location", "expertise", "page"] as const;

export function rawCriteriaOf(params: Params): RawCriteria {
  return Object.fromEntries(
    NAMES.flatMap((name) => {
      const given = params[name];
      const first = typeof given === "string" ? given : given?.[0];
      return first === undefined ? [] : [[name, first]];
    }),
  );
}
