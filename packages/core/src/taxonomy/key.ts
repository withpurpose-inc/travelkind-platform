// The key a new term is saved under, made from its label (docs/03 §4).
const MAX_KEY_LENGTH = 40;
const FALLBACK = "term";

const slugOf = (label: string) =>
  label
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, MAX_KEY_LENGTH)
    .replace(/_+$/g, "");

// The label's words, and a number after them where the kind has them already.
export function keyFor(label: string, taken: ReadonlySet<string>): string {
  const base = slugOf(label) || FALLBACK;
  let key = base;
  for (let number = 2; taken.has(key); number += 1) key = `${base}_${number}`;
  return key;
}
