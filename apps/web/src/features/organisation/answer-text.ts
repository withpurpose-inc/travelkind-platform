// An answer as the lists show it: only words, and nothing where it is another kind.
import type { Answer } from "@travelkind/core";

export const textOf = (answer: Answer | undefined): string | undefined =>
  typeof answer === "string" ? answer : undefined;
