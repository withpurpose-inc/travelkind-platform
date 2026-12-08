// A form can send one name several times, as ticked choices do. Those values
// travel as one entry, one to a line: a choice's key holds no line break.
const BETWEEN = "\n";

export const joinEntries = (values: ReadonlyArray<string>) => values.join(BETWEEN);

// The values an entry holds, blanks left out.
export const splitEntry = (entry: string | undefined): string[] =>
  (entry ?? "")
    .split(BETWEEN)
    .map((value) => value.trim())
    .filter(Boolean);
