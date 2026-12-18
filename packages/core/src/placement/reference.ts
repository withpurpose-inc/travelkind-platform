// What a placement is called: by people, and in its public address.
const SLUG_LENGTH = 60;
const REFERENCE_DIGITS = 3;

export const referenceOf = (number: number) =>
  `PLC-${String(number).padStart(REFERENCE_DIGITS, "0")}`;

// Whether something could be a placement's address, which `slugFor` makes of
// letters, digits and single dashes. Addresses come from the browser, which can
// send anything, and the database fails on what it can't hold (as for an ID).
export const isSlug = (value: string) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

// The title in plain letters, with the number to keep it the only one. A title
// with none of those letters leaves the word "placement".
export function slugFor(title: string, number: number): string {
  const words = title
    .normalize("NFKD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean)
    .join("-")
    .slice(0, SLUG_LENGTH)
    .replace(/-$/, "");
  return `${words || "placement"}-${number}`;
}
