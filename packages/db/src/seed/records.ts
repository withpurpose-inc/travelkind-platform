// The made-up records a database is seeded with (docs/07, M0). Each is marked as
// made up, and nothing here may read as TravelKind's own wording (docs/03 §4).
import {
  currentForm,
  fieldsOf,
  toBeSupplied,
  type Answer,
  type Answers,
  type Delivery,
  type FieldType,
  type NotificationDraft,
  type Role,
} from "@travelkind/core";

// A domain reserved for examples: nothing sent to it can arrive.
const address = (who: string) => `seed.${who}@example.test`;
const placeholder = (what: string) => toBeSupplied("Seed placeholder", what);

// Fixed, so that running the seed again finds what it saved before.
const savedId = (number: number) => `5eed0000-0000-4000-8000-${String(number).padStart(12, "0")}`;

const person = (number: number, role: Role, who: string, name: string) => ({
  id: savedId(number),
  // The entry in the history saying that they were added.
  eventId: savedId(100 + number),
  email: address(who),
  name: `[Fictional] ${name}`,
  role,
});

export const PEOPLE = [
  person(1, "volunteer", "volunteer", "Volunteer"),
  person(2, "host_member", "host", "Host member"),
  person(3, "admin", "admin", "Admin"),
];

// One message for each way a message can end. None is left waiting: nothing
// would send it, and the check on delivery would report it.
const DELIVERIES: ReadonlyArray<Delivery> = [
  { status: "sent", provider: "seed", messageId: "seed-sent" },
  { status: "failed" },
  { status: "suppressed" },
];

export const MESSAGES = DELIVERIES.map((delivery) => {
  const draft: NotificationDraft<Role> = {
    eventType: "seed.example",
    dedupeKey: `seed:${delivery.status}`,
    recipientEmail: address("volunteer"),
    role: "volunteer",
    templateKey: "seed.example",
    data: {},
    purpose: "information",
  };
  return { draft, delivery };
});

// One fictional organisation in each status, for Admin's directory. The active
// one was signed for by the Host member above.
const organisationId = (number: number) => savedId(200 + number);

// What an answer of each type is made up as, given the keys the field offers.
const MADE_UP_ANSWERS: Record<FieldType, (offered: string[]) => Answer> = {
  short_text: () => "[Fictional] Something short",
  long_text: () => "[Fictional] Something longer, made up for the seed.",
  email_address: () => address("host"),
  web_address: () => "https://example.test",
  tick_box: () => true,
  choice: ([first]) => first,
  multi_choice: (offered) => offered.slice(0, 1),
};

// The details with a name, and, for one that is to be ready to sign, every answer
// the form needs to sign. Taken from the form, so that the seed keeps up with it.
function details(name: string, complete: boolean): Answers {
  const required = fieldsOf(currentForm("organisation_details")).filter(
    ({ requiredFor }) => requiredFor === "signing",
  );
  const answers = complete
    ? Object.fromEntries(
        required.map(({ key, type, options = [] }) => [
          key,
          MADE_UP_ANSWERS[type](options.map((option) => option.key)),
        ]),
      )
    : {};
  return { ...answers, organisation_name: `[Fictional] ${name}` };
}

export const ORGANISATIONS = [
  { id: organisationId(1), status: "draft", details: details("Draft Trust", false) },
  { id: organisationId(2), status: "ready_to_sign", details: details("Ready Trust", true) },
  { id: organisationId(3), status: "active", details: details("Active Trust", true) },
] as const;

// The conditions a Host signs, until TravelKind supplies them.
export const CONDITIONS = {
  label: placeholder("conditions version"),
  body: placeholder("the Host conditions"),
  isCurrent: true,
};

export const BLOCK = { key: "seed.placeholder", body: placeholder("wording") };

// Wording for a section the form does not have, so that it changes no form.
export const OVERRIDE = {
  target: { formKey: "organisation_details", target: "section", targetKey: "seed-placeholder" },
  values: { label: placeholder("section label") },
} as const;
