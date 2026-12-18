// Why a send failed, in words fit to keep. A host that resolves to several
// addresses and refuses on all of them throws an AggregateError with no words of
// its own, so the words are those of the errors it holds.

const reasonsOf = (error: Error): ReadonlyArray<string> => {
  if (error.message) return [error.message];
  if (error instanceof AggregateError) {
    const held = (error.errors as ReadonlyArray<unknown>).flatMap(reasonsOfAnything);
    if (held.length > 0) return held;
  }
  // A kind of error is all some say.
  const { code } = error as Error & { code?: unknown };
  return [typeof code === "string" && code ? code : error.name];
};

const reasonsOfAnything = (thrown: unknown): ReadonlyArray<string> =>
  thrown instanceof Error ? reasonsOf(thrown) : [String(thrown)];

// Not yet scrubbed: a mail server's refusal may name who the message was for.
export const reasonOf = (thrown: unknown): string => reasonsOfAnything(thrown).join("; ");
