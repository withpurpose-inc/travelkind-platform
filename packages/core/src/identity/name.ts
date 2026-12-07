// A person's name as they typed it. One field, taken as written: names do not all
// split into a first and a last.

// In characters, however many bytes each takes.
export const LONGEST_NAME = 120;

// Control characters, and the marks that turn the direction of what follows
// them, which could make a line say something it does not.
const UNWRITABLE = /[\p{Cc}؜‎‏‪-‮⁦-⁩]/u;

export type TypedName =
  // No name is a name left blank.
  Readonly<{ ok: true; name?: string }> | Readonly<{ ok: false }>;

export function typedName(given: string): TypedName {
  const name = given.normalize("NFC").replace(/\s+/g, " ").trim();
  if (UNWRITABLE.test(name) || [...name].length > LONGEST_NAME) return { ok: false };
  return { ok: true, name: name || undefined };
}
