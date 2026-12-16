// What an application is called by people.
const REFERENCE_DIGITS = 3;

export const referenceOf = (number: number) =>
  `APP-${String(number).padStart(REFERENCE_DIGITS, "0")}`;
