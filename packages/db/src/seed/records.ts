// The made-up records a database is seeded with (docs/07, M0). Each is marked as
// made up, and nothing here may read as TravelKind's own wording (docs/03 §4).
import { toBeSupplied, type Delivery, type NotificationDraft, type Role } from "@travelkind/core";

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

// The conditions a Host signs, until TravelKind supplies them.
export const CONDITIONS = {
  label: placeholder("conditions version"),
  body: placeholder("the Host conditions"),
  isCurrent: true,
};

export const BLOCK = { key: "seed.placeholder", body: placeholder("wording") };

export const OVERRIDE = {
  fieldSetKey: "placement",
  target: "section",
  targetKey: "seed-placeholder",
  label: placeholder("section label"),
} as const;
