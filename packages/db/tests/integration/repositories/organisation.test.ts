// Organisations as the database keeps them.
import { StaleWriteError, type OrganisationDetails } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createOrganisationRepository } from "../../../src/repositories/organisation";
import { organisation, organisationMember } from "../../../src/schema/organisation";
import { migratedDatabase } from "../schema/migrated";
import { expectHeldBack } from "./held-back";

const database = migratedDatabase();
const organisations = createOrganisationRepository();
const NOBODY = "00000000-0000-4000-8000-000000000001";
const ADMIN = { kind: "admin" } as const;

const VALUES: OrganisationDetails = {
  status: "draft",
  details: { organisation_name: "Made-up Trust", declared: true },
  detailsFormVersion: 2,
};

const addPerson = async (name = "owner") => (await database.addUser(`${name}@example.test`)).id;
const create = (ownerId: string, values = VALUES) =>
  database.run((context) => organisations.create(context, ownerId, values));
const ofMember = (userId: string) =>
  database.run((context) => organisations.ofMember(context, userId));
const find = (id: string, scope: Parameters<typeof organisations.find>[1] = ADMIN) =>
  database.run((context) => organisations.find(context, scope, id));

describe("an organisation", () => {
  it("is made with its owner, and given back as it was saved", async () => {
    const owner = await addPerson();
    const made = await create(owner);
    expect(made).toEqual({ ...VALUES, id: made.id, version: 1, memberIds: [owner] });
    await expect(ofMember(owner)).resolves.toEqual(made);
    await expect(find(made.id)).resolves.toEqual(made);
    const members = await database.write((s) => s.select().from(organisationMember));
    expect(members).toMatchObject([
      { organisationId: made.id, userId: owner, memberRole: "owner" },
    ]);
  });

  it("is given back with the time it became active", async () => {
    const { id } = await create(await addPerson());
    const activatedAt = new Date("2026-12-01T09:00:00Z");
    await database.write((s) => s.update(organisation).set({ status: "active", activatedAt }));
    await expect(find(id)).resolves.toMatchObject({ status: "active", activatedAt });
  });

  it("is found only by its own members", async () => {
    const [owner, other] = [await addPerson(), await addPerson("other")];
    const mine = await create(owner);
    const theirs = await create(other);
    await expect(ofMember(owner)).resolves.toEqual(mine);
    await expect(ofMember(other)).resolves.toEqual(theirs);
    await expect(ofMember(NOBODY)).resolves.toBeUndefined();
  });

  it("is outside the scope of another Host's organisation", async () => {
    const mine = await create(await addPerson());
    const theirs = await create(await addPerson("other"));
    const scope = { kind: "host", organisationId: mine.id } as const;
    await expect(find(mine.id, scope)).resolves.toEqual(mine);
    await expect(find(theirs.id, scope)).resolves.toBeUndefined();
    await expect(find(theirs.id)).resolves.toEqual(theirs);
  });

  it("is not there under an ID nothing has", async () => {
    await create(await addPerson());
    await expect(find(NOBODY)).resolves.toBeUndefined();
  });

  it("is not made twice for one person, nor left without one", async () => {
    const owner = await addPerson();
    await create(owner);
    await expect(create(owner)).rejects.toMatchObject({
      cause: { constraint: "organisation_member_one_each" },
    });
    await expect(database.write((s) => s.select().from(organisation))).resolves.toHaveLength(1);
  });

  const CHANGED: OrganisationDetails = {
    status: "ready_to_sign",
    details: { organisation_name: "Renamed" },
    detailsFormVersion: 3,
  };
  const save = (read: Awaited<ReturnType<typeof create>>, values = CHANGED) =>
    database.run((context) => organisations.save(context, read, values));

  it("is saved over what was read, at its next version", async () => {
    const made = await create(await addPerson());
    const changed = await save(made);
    expect(changed).toEqual({ ...made, ...CHANGED, version: 2 });
    await expect(find(made.id)).resolves.toEqual(changed);
  });

  it("is not saved over what has changed since it was read", async () => {
    const made = await create(await addPerson());
    const changed = await save(made);
    await expect(save(made, VALUES)).rejects.toBeInstanceOf(StaleWriteError);
    await expect(find(made.id)).resolves.toEqual(changed);
  });
});

describe("the organisations that have not signed", () => {
  const locked = () => database.run((context) => organisations.lockUnsigned(context));
  const sign = () =>
    database.write((s) =>
      s.update(organisation).set({ status: "active", activatedAt: new Date() }),
    );

  it("are none to begin with", async () => {
    await expect(locked()).resolves.toEqual([]);
  });

  it("are every one but the active, each with its members, in one order", async () => {
    const signed = await create(await addPerson("signed"));
    await sign();
    const owners = [await addPerson("one"), await addPerson("two"), await addPerson("three")];
    const made = [
      await create(owners[0]),
      await create(owners[1], { ...VALUES, status: "ready_to_sign" }),
      await create(owners[2]),
    ];
    const found = await locked();
    expect(found).toEqual(made.sort((one, two) => one.id.localeCompare(two.id)));
    expect(found.map(({ id }) => id)).not.toContain(signed.id);
  });

  it("are kept from changing until the transaction ends", async () => {
    const made = await create(await addPerson());
    await expectHeldBack(
      database,
      async (context) => void (await organisations.lockUnsigned(context)),
      async (context) => void (await organisations.save(context, made, VALUES)),
    );
  });
});

describe("the lock on a person's organisation", () => {
  it("keeps a second holder for the same person waiting", async () => {
    const take = (context: Parameters<typeof organisations.lockMember>[0]) =>
      organisations.lockMember(context, NOBODY);
    await expectHeldBack(database, take, take);
  });

  it("leaves another person's free", async () => {
    await database.run(async (context) => {
      await organisations.lockMember(context, NOBODY);
      await database.run((other) => organisations.lockMember(other, "another"));
    });
  });
});

describe("activating an organisation", () => {
  it("makes it active at once, moves its version on, and gives it back so", async () => {
    const owner = await addPerson();
    const made = await create(owner, { ...VALUES, status: "ready_to_sign" });
    const active = await database.run((context) => organisations.activate(context, made));
    expect(active).toMatchObject({ id: made.id, status: "active", version: 2, memberIds: [owner] });
    expect(active.activatedAt).toBeInstanceOf(Date);
    await expect(ofMember(owner)).resolves.toEqual(active);
  });

  it("is refused as a stale write when it changed after it was read", async () => {
    const made = await create(await addPerson(), { ...VALUES, status: "ready_to_sign" });
    await database.run((context) => organisations.save(context, made, VALUES));
    await expect(database.run((context) => organisations.activate(context, made))).rejects.toThrow(
      StaleWriteError,
    );
  });
});

describe("the number of organisations", () => {
  const counts = () => database.run((context) => organisations.countByStatus(context));

  it("is nothing where there are none", async () => {
    await expect(counts()).resolves.toEqual({});
  });

  it("is told for each status that any is in, as a number", async () => {
    await create(await addPerson("one"));
    await create(await addPerson("two"));
    await create(await addPerson("three"), { ...VALUES, status: "ready_to_sign" });
    await expect(counts()).resolves.toEqual({ draft: 2, ready_to_sign: 1 });
  });
});

describe("organisations by their IDs", () => {
  const many = (ids: string[]) => database.run((context) => organisations.findMany(context, ids));

  it("are those the IDs name, with their members, and none for no IDs or an ID that names none", async () => {
    const one = await create(await addPerson("one"));
    const two = await create(await addPerson("two"));
    await create(await addPerson("three"));
    const found = await many([two.id, one.id, "00000000-0000-4000-8000-000000000000"]);
    expect(found.map(({ id }) => id).sort()).toEqual([one.id, two.id].sort());
    expect(found.find(({ id }) => id === one.id)?.memberIds).toEqual(one.memberIds);
    expect(await many([])).toEqual([]);
  });
});

describe("a page of organisations", () => {
  const page = (limit: number, offset: number) =>
    database.run((context) => organisations.listPage(context, { limit, offset }));

  it("is the newest first, with the members of each, as many as asked for from where asked", async () => {
    const one = await create(await addPerson("one"));
    const two = await create(await addPerson("two"));
    const three = await create(await addPerson("three"));
    expect((await page(10, 0)).map(({ id }) => id)).toEqual([three.id, two.id, one.id]);
    expect((await page(10, 0))[0].memberIds).toEqual(three.memberIds);
    expect((await page(2, 1)).map(({ id }) => id)).toEqual([two.id, one.id]);
    expect(await page(2, 5)).toEqual([]);
  });
});
