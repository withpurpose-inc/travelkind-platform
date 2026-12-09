// People and their roles in PostgreSQL.
import { ROLES, StaleWriteError, type UserDraft } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createUserRepository } from "../../../src/repositories/user";
import { user, userRole } from "../../../src/schema/identity";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const users = createUserRepository();

const ID = "00000000-0000-4000-8000-000000000001";

const add = (draft: UserDraft = { email: "person@example.test" }) =>
  database.run((context) => users.add(context, draft));

async function addOne(draft?: UserDraft) {
  const added = await add(draft);
  if (!added) throw new Error("not saved");
  return added;
}

const find = (id: string) => database.run((context) => users.find(context, id));
const findByEmail = (email: string) => database.run((context) => users.findByEmail(context, email));
const verify = (read: Parameters<typeof users.markEmailVerified>[1]) =>
  database.run((context) => users.markEmailVerified(context, read));
const rolesOf = (id: string) => database.run((context) => users.rolesOf(context, id));
const grant = (id: string, role: (typeof ROLES)[number]) =>
  database.run((context) => users.grantRole(context, id, role));
const anyoneHolds = (role: (typeof ROLES)[number]) =>
  database.run((context) => users.anyoneHolds(context, role));

const rows = () => database.write((session) => session.select().from(user));

describe("adding a user", () => {
  it("saves them unverified, with no name, at a first version", async () => {
    const added = await addOne();
    expect(added).toEqual({
      id: added.id,
      version: 1,
      email: "person@example.test",
      createdAt: expect.any(Date),
    });
    expect(await find(added.id)).toEqual(added);
  });

  it("keeps a name and an ID that are given", async () => {
    const draft = { id: ID, email: "person@example.test", name: "A person" };
    await expect(add(draft)).resolves.toEqual({
      ...draft,
      version: 1,
      createdAt: expect.any(Date),
    });
  });

  it("keeps the address in small letters", async () => {
    await expect(add({ email: "Person@Example.TEST" })).resolves.toMatchObject({
      email: "person@example.test",
    });
  });

  it("takes only what a draft holds from an object that holds more", async () => {
    // Allowed by the types, as any object with the draft's fields and others is.
    const more = { email: "person@example.test", version: 9, emailVerifiedAt: new Date(0) };
    await expect(add(more)).resolves.toEqual({
      id: expect.any(String),
      version: 1,
      email: more.email,
      createdAt: expect.any(Date),
    });
  });

  it.each(["person@example.test", "PERSON@example.test"])(
    "refuses a second user with the address, however typed: %s",
    async (email) => {
      const first = await addOne();
      await expect(add({ email, name: "Another" })).resolves.toBeUndefined();
      expect(await rows()).toHaveLength(1);
      expect(await find(first.id)).toEqual(first);
    },
  );

  it("refuses a second user with the ID", async () => {
    await addOne({ id: ID, email: "one@example.test" });
    await expect(add({ id: ID, email: "two@example.test" })).resolves.toBeUndefined();
    expect(await rows()).toHaveLength(1);
  });

  it.each(["jos\u00e9@example.test", "\u212Aate@example.test", "one @example.test", ""])(
    "fails on an address that can't be kept: %j",
    async (email) => {
      await expect(add({ email })).rejects.toMatchObject({
        cause: { constraint: "user_email_normalised" },
      });
    },
  );
});

describe("finding a user", () => {
  it("answers with when the app first kept them, not when asked", async () => {
    const added = await addOne();
    const [row] = await rows();
    expect((await find(added.id))?.createdAt).toEqual(row.createdAt);
  });

  it("is by ID or by the address, however typed", async () => {
    await addOne({ email: "other@example.test" });
    const added = await addOne();
    await expect(find(added.id)).resolves.toEqual(added);
    await expect(findByEmail("PERSON@example.TEST")).resolves.toEqual(added);
  });

  it("gives nothing for an ID or an address nobody has", async () => {
    await addOne();
    await expect(find(ID)).resolves.toBeUndefined();
    await expect(findByEmail("nobody@example.test")).resolves.toBeUndefined();
  });

  it("does not take a look-alike address for the one kept", async () => {
    await addOne({ email: "kate@example.test" });
    await expect(findByEmail("\u212Aate@example.test")).resolves.toBeUndefined();
  });
});

describe("verifying an address", () => {
  it("notes when, and moves the version on", async () => {
    const added = await addOne();
    await verify(added);
    await expect(find(added.id)).resolves.toEqual({
      ...added,
      version: 2,
      emailVerifiedAt: expect.any(Date),
    });
  });

  it("changes nothing for a user already verified", async () => {
    const added = await addOne();
    await verify(added);
    const verified = await find(added.id);
    if (!verified) throw new Error("not found");
    await verify(verified);
    await expect(find(added.id)).resolves.toEqual(verified);
  });

  it("is refused when the user changed after being read", async () => {
    const added = await addOne();
    await verify(added);
    await expect(verify(added)).rejects.toBeInstanceOf(StaleWriteError);
    await expect(find(added.id)).resolves.toMatchObject({ version: 2 });
  });
});

describe("roles", () => {
  it("are none for a new user", async () => {
    const { id } = await addOne();
    await expect(rolesOf(id)).resolves.toEqual([]);
  });

  it("are each added once, and listed in the app's order", async () => {
    const { id } = await addOne();
    await expect(grant(id, "admin")).resolves.toBe(true);
    await expect(grant(id, "volunteer")).resolves.toBe(true);
    await expect(grant(id, "admin")).resolves.toBe(false);
    await expect(rolesOf(id)).resolves.toEqual(["volunteer", "admin"]);
    expect(await database.write((s) => s.select().from(userRole))).toHaveLength(2);
  });

  it("belong to one user", async () => {
    const one = await addOne({ email: "one@example.test" });
    const two = await addOne({ email: "two@example.test" });
    await grant(one.id, "host_member");
    await expect(rolesOf(two.id)).resolves.toEqual([]);
  });

  it("can't be given to a user who does not exist", async () => {
    await expect(grant(ID, "admin")).rejects.toMatchObject({
      cause: { constraint: "user_role_user_id_user_id_fk" },
    });
  });

  it("are held by someone, or by nobody, for each role", async () => {
    const { id } = await addOne();
    await grant(id, "host_member");
    await expect(anyoneHolds("host_member")).resolves.toBe(true);
    await expect(anyoneHolds("admin")).resolves.toBe(false);
    await grant(id, "admin");
    await expect(anyoneHolds("admin")).resolves.toBe(true);
  });
});

describe("everyone who holds a role", () => {
  const holding = (role: (typeof ROLES)[number]) =>
    database.run((context) => users.holding(context, role));

  it("is each of them once, whatever else they hold, and nobody else", async () => {
    const first = await addOne();
    const second = await addOne({ email: "second@example.test" });
    await addOne({ email: "neither@example.test" });
    await grant(first.id, "admin");
    await grant(first.id, "host_member");
    await grant(second.id, "admin");
    const found = await holding("admin");
    expect(found.map(({ id }) => id).sort()).toEqual([first.id, second.id].sort());
    expect(found.map(({ email }) => email)).toContain("second@example.test");
    await expect(holding("volunteer")).resolves.toEqual([]);
  });
});

describe("setting a user's name", () => {
  const setName = (read: Parameters<typeof users.setName>[1], name?: string) =>
    database.run((context) => users.setName(context, read, name));

  it("keeps it, or removes it, and moves the version each time", async () => {
    const added = await addOne();
    await setName(added, "Ada Obi");
    const named = await find(added.id);
    expect(named).toMatchObject({ name: "Ada Obi", version: 2 });
    await setName(named!, undefined);
    expect(await find(added.id)).toEqual({ ...added, version: 3 });
  });

  it("refuses one based on an older reading, and keeps what is there", async () => {
    const added = await addOne();
    await setName(added, "First");
    await expect(setName(added, "Second")).rejects.toBeInstanceOf(StaleWriteError);
    expect(await find(added.id)).toMatchObject({ name: "First", version: 2 });
  });
});

describe("moving a user to another address", () => {
  const setEmail = (read: Parameters<typeof users.setEmail>[1], email: string) =>
    database.run((context) => users.setEmail(context, read, email));

  it("keeps it in lower case, verified, and moves the version", async () => {
    const added = await addOne();
    await setEmail(added, "Moved@Example.test");
    const found = await find(added.id);
    expect(found).toMatchObject({ email: "moved@example.test", version: 2 });
    expect(found?.emailVerifiedAt).toBeInstanceOf(Date);
  });

  it("refuses one based on an older reading, or an address someone has", async () => {
    const added = await addOne();
    await setEmail(added, "first@example.test");
    await expect(setEmail(added, "second@example.test")).rejects.toBeInstanceOf(StaleWriteError);
    const other = await database.run((context) =>
      users.add(context, { email: "held@example.test" }),
    );
    await expect(setEmail(other!, "first@example.test")).rejects.toThrow();
    expect(await find(other!.id)).toMatchObject({ email: "held@example.test" });
  });
});
