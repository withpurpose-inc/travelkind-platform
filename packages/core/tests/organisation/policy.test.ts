// The organisation rows of the permission matrix (docs/04), the refused cells
// too.
import { describe, expect, it } from "vitest";
import {
  mayCreateOrganisation,
  mayEditDetails,
  mayReadOrganisation,
  maySign,
  type Actor,
} from "../../src";
import { actor, ADMIN, HOST, organisation, OTHER_HOST, VOLUNTEER } from "./memory";

const READY = organisation({ status: "ready_to_sign" });

type Row = readonly [
  who: string,
  actor: Actor | undefined,
  may: Readonly<{ create: boolean; edit: boolean; read: boolean; sign: boolean }>,
];

const NOTHING = { create: false, edit: false, read: false, sign: false };

const MATRIX: ReadonlyArray<Row> = [
  ["nobody signed in", undefined, NOTHING],
  ["a Volunteer", VOLUNTEER, NOTHING],
  ["a member", HOST, { create: true, edit: true, read: true, sign: true }],
  ["a Host member of another", OTHER_HOST, { ...NOTHING, create: true }],
  ["an Admin", ADMIN, { ...NOTHING, read: true }],
  [
    "a member who is Admin too",
    actor(HOST.userId, "host_member", "admin"),
    { create: true, edit: true, read: true, sign: true },
  ],
  ["a member whose address is not verified", { ...HOST, emailVerified: false }, NOTHING],
  // Listed as a member, without the role.
  ["a member no longer a Host member", actor(HOST.userId, "volunteer"), NOTHING],
];

describe("an organisation", () => {
  it.each(MATRIX)("is open to %s as the matrix says", (_, who, may) => {
    expect({
      create: mayCreateOrganisation(who),
      edit: mayEditDetails(who, READY),
      read: mayReadOrganisation(who, READY),
      sign: maySign(who, READY),
    }).toEqual(may);
  });

  it.each(["draft", "active"] as const)("can't be signed while %s", (status) => {
    expect(maySign(HOST, organisation({ status }))).toBe(false);
  });

  it.each(["draft", "ready_to_sign", "active"] as const)(
    "has its details edited by a member while %s",
    (status) => {
      expect(mayEditDetails(HOST, organisation({ status }))).toBe(true);
    },
  );
});
