// An answer as the lists show it: only words, and nothing where it is another kind.
export const textOf = (answer: unknown): string | undefined =>
  typeof answer === "string" ? answer : undefined;
