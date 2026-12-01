// What the database itself guarantees about organisations and their members.
import { MEMBER_ROLES, ORGANISATION_STATUSES } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { organisation, organisationMember } from "../../../src/schema/organisation";
import { migratedDatabase } from "./migrated";
import { addOrganisation } from "./organisation-rows";

const database = migratedDatabase();

const SINCE = new Date("2026-12-01T09:00:00Z");
const save = (values: Parameters<typeof addOrganisation>[1]) =>
  database.refusal((session) => addOrganisation(session, values));

describe("organisation", () => {
  it("starts at its first version, never activated", async () => {
    const saved = await database.write((session) => addOrganisation(session));
    expect(saved).toMatchObject({ version: 1, activatedAt: null });
  });

  it("accepts every status core lists", async () => {
    for (const status of ORGANISATION_STATUSES) {
      const activatedAt = status === "active" ? SINCE : null;
      await expect(save({ status, activatedAt })).resolves.toBe("accepted");
    }
  });

  it("refuses a status core does not list", async () => {
    await database.write((session) => addOrganisation(session));
    await expect(
      database.refusal((session) =>
        session.execute(sql`UPDATE organisation SET status = 'suspended'`),
      ),
    ).resolves.toBe("organisation_status_known");
  });

  it.each([
    ["active without a time it became so", { status: "active" as const }],
    ["a draft with one", { status: "draft" as const, activatedAt: SINCE }],
    ["ready to sign with one", { status: "ready_to_sign" as const, activatedAt: SINCE }],
  ])("is never %s", async (_, values) => {
    await expect(save(values)).resolves.toBe("organisation_active_since");
  });
});

describe("organisation_member", () => {
  const join = (organisationId: string, userId: string, memberRole = "owner") =>
    database.refusal((session) =>
      session.execute(
        sql`INSERT INTO ${organisationMember} (organisation_id, user_id, member_role)
            VALUES (${organisationId}, ${userId}, ${memberRole})`,
      ),
    );
  const another = () => database.write((session) => addOrganisation(session));

  it("accepts every role core lists", async () => {
    const { id } = await another();
    for (const [number, role] of MEMBER_ROLES.entries()) {
      const person = await database.addUser(`member${number}@example.test`);
      await expect(join(id, person.id, role)).resolves.toBe("accepted");
    }
  });

  it("refuses a role core does not list", async () => {
    const { id } = await another();
    const person = await database.addUser();
    await expect(join(id, person.id, "admin")).resolves.toBe("organisation_member_role_known");
  });

  it("puts a person in one organisation", async () => {
    const [first, second] = [await another(), await another()];
    const person = await database.addUser();
    await expect(join(first.id, person.id)).resolves.toBe("accepted");
    await expect(join(second.id, person.id)).resolves.toBe("organisation_member_one_each");
  });

  it("needs an organisation that exists, and keeps it from being removed", async () => {
    const person = await database.addUser();
    await expect(join(person.id, person.id)).resolves.toBe(
      "organisation_member_organisation_id_organisation_id_fk",
    );
    const { id } = await another();
    await join(id, person.id);
    await expect(database.refusal((s) => s.delete(organisation))).resolves.toBe(
      "organisation_member_organisation_id_organisation_id_fk",
    );
  });
});
