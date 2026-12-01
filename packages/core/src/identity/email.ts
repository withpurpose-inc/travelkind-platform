// An address is kept in one spelling, so that one account is one address. Only
// the capitals of ASCII are made small: lower-casing other letters can turn one
// into plain ASCII, and so one person's address into another's. What can't be an
// address is left as it is, for the checks that refuse it.
export const normaliseEmail = (address: string) =>
  address.replace(/[A-Z]+/g, (capitals) => capitals.toLowerCase());

// An address as an auth provider is given it: spelled as it is kept, and refused
// with a letter outside ASCII, which a provider may lower-case into another
// person's address.
export function asciiAddress(typed: string) {
  const kept = normaliseEmail(typed);
  // The refusal doesn't repeat the address.
  if ([...kept].some((letter) => letter > "\x7f")) {
    throw new Error("The address has a letter outside ASCII");
  }
  return kept;
}
