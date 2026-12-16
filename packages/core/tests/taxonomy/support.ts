// What the tests of the lists share.
import { manageTaxonomy, type Actor } from "../../src";
import { actor, HOST, inMemory } from "../organisation/memory";
import { termsMemory } from "./memory";

export const NOT_ADMINS: ReadonlyArray<readonly [string, Actor | undefined]> = [
  ["nobody signed in", undefined],
  ["a Host", HOST],
  ["a Volunteer", actor("vee", "volunteer")],
];

export function setUp(...held: Parameters<typeof termsMemory>) {
  const memory = inMemory();
  const kept = termsMemory(...held);
  return { ...memory, ...kept, ...manageTaxonomy({ ...memory, terms: kept.terms }) };
}
