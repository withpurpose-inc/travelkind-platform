// An address is kept in one spelling, so that one account is one address. Only
// the capitals of ASCII are made small: lower-casing other letters can turn one
// into plain ASCII, and so one person's address into another's. What can't be an
// address is left as it is, for the checks that refuse it.
export const normaliseEmail = (address: string) =>
  address.replace(/[A-Z]+/g, (capitals) => capitals.toLowerCase());
