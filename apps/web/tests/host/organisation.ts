// An organisation a Host's page tests are given.
import {
  currentForm,
  fieldsOf,
  type Organisation,
  type OrganisationStatus,
} from "@travelkind/core";

// An answer that each type accepts.
const GOOD = {
  short_text: "Something",
  long_text: "Something longer",
  email_address: "host@example.test",
  web_address: "https://example.test",
  tick_box: true,
  // The organisation form has no choices: a form's own key would go here.
  choice: "first",
  multi_choice: ["first"],
} as const;

// Everything signing needs.
export const COMPLETE = Object.fromEntries(
  fieldsOf(currentForm("organisation_details"))
    .filter(({ requiredFor }) => requiredFor === "signing")
    .map(({ key, type }) => [key, GOOD[type]]),
);

export const held = (status: OrganisationStatus, details: object = {}): Organisation => ({
  id: "o1",
  version: 4,
  status,
  details: details as Organisation["details"],
  detailsFormVersion: 1,
  // The Host the guard answers for.
  memberIds: ["u1"],
});
