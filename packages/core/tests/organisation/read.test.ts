// Reading organisations, each as far as the person may (docs/04).
import { describe, expect, it } from "vitest";
import { ownOrganisation, readOrganisation, type Actor } from "../../src";
import { actor, ADMIN, HOST, idOf, inMemory, organisation, OTHER_HOST, VOLUNTEER } from "./memory";

const MINE = organisation();
const THEIRS = organisation({ id: idOf(2), memberIds: [OTHER_HOST.userId] });
const NEW_HOST = actor("new", "host_member");
const unverified = { ...HOST, emailVerified: false };
const formerHost = actor(HOST.userId, "volunteer");

const setUp = () => {
  const memory = inMemory(MINE, THEIRS);
  return { ...memory, own: ownOrganisation(memory), read: readOrganisation(memory) };
};

describe("one's own organisation", () => {
  it("is answered to its member", async () => {
    await expect(setUp().own(HOST)).resolves.toEqual({ outcome: "found", organisation: MINE });
  });

  it("is none yet for a Host member who has saved nothing", async () => {
    await expect(setUp().own(NEW_HOST)).resolves.toEqual({ outcome: "none" });
  });

  it.each<[string, Actor | undefined]>([
    ["nobody signed in", undefined],
    ["a Volunteer", VOLUNTEER],
    ["an Admin", ADMIN],
    ["a member whose address is not verified", unverified],
    ["a member no longer a Host member", formerHost],
  ])("is denied to %s", async (_, who) => {
    await expect(setUp().own(who)).resolves.toEqual({ outcome: "denied" });
  });
});

describe("an organisation by its ID", () => {
  it("is answered to its member, in a Host's scope", async () => {
    const { read, calls } = setUp();
    await expect(read(HOST, MINE.id)).resolves.toEqual(MINE);
    expect(calls).toEqual(["of host", "find host"]);
  });

  it.each([MINE, THEIRS])("is answered to an Admin, in an Admin's scope: $id", async (wanted) => {
    const { read, calls } = setUp();
    await expect(read(ADMIN, wanted.id)).resolves.toEqual(wanted);
    expect(calls).toEqual(["find admin"]);
  });

  it.each<[string, Actor | undefined]>([
    ["nobody signed in", undefined],
    ["a Volunteer", VOLUNTEER],
    ["a Host member of another", OTHER_HOST],
    ["a Host member with none", NEW_HOST],
    ["a member whose address is not verified", unverified],
    ["a member no longer a Host member", formerHost],
    ["an Admin whose address is not verified", { ...ADMIN, emailVerified: false }],
  ])("is not there for %s", async (_, who) => {
    await expect(setUp().read(who, MINE.id)).resolves.toBeUndefined();
  });

  it("is not there when there is none", async () => {
    await expect(setUp().read(ADMIN, idOf(9))).resolves.toBeUndefined();
  });

  it.each(["", "1", "not-an-id", `${MINE.id}x`, "' OR true --"])(
    "is not looked for by what is no ID: %j",
    async (id) => {
      const { read, calls } = setUp();
      await expect(read(ADMIN, id)).resolves.toBeUndefined();
      expect(calls).toEqual([]);
    },
  );
});
