// The wording of the forms through the services as the app has them: what Admin
// changes is what Hosts and Admin see next, and what is kept of it.
import { currentForm, type Actor, type WordingTarget } from "@travelkind/core";
import { createDatabase, createUserRepository } from "@travelkind/db";
import { randomUUID } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp } from "../../../../tools/test-app";
import { query } from "../../../../tools/test-database";
import { createServices, loadConfig, type Services } from "../../src";

const FORM = currentForm("organisation_details");
const FIELD = FORM.sections[0].fields[0];
const target: WordingTarget = {
  formKey: "organisation_details",
  target: "field",
  targetKey: FIELD.key,
};

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services;
let admin: Actor;

beforeEach(async () => {
  app = await createTestApp();
  services = createServices(loadConfig(app.env), { report: () => {} });
  const database = createDatabase({ url: app.url, poolSize: 1 });
  try {
    const users = createUserRepository();
    const added = await database.transaction.run((context) =>
      users.add(context, { email: `tk-admin-${randomUUID()}@example.test` }),
    );
    admin = { userId: added!.id, roles: ["admin"], emailVerified: true };
  } finally {
    await database.close();
  }
});
afterEach(async () => {
  await services.close();
  await app.drop();
});

const labelNow = async () =>
  (await services.wording.form("organisation_details")).sections[0].fields[0].wording.label;

describe("changing the wording of a form", () => {
  it("shows to Hosts, to Admin's directory, and is kept with its history and its audit", async () => {
    const id = randomUUID();
    await query(
      app.url,
      `INSERT INTO organisation (id, status, details, details_field_set_version)
       VALUES ('${id}', 'draft', '{}', 1)`,
    );
    expect(await labelNow()).toBe(FIELD.wording.label);
    await expect(
      services.wording.change(admin, { target, version: 0, typed: { label: "Our legal name" } }),
    ).resolves.toEqual({ outcome: "changed" });
    expect(await labelNow()).toBe("Our legal name");
    const seen = await services.directory.organisations.detail(admin, id);
    expect(seen?.form.sections[0].fields[0].wording.label).toBe("Our legal name");
    expect(await query(app.url, "SELECT label, version FROM content_override")).toEqual([
      { label: "Our legal name", version: 1 },
    ]);
    expect(
      await query(
        app.url,
        "SELECT subject_type, version, changed_by FROM content_history WHERE subject_type = 'content_override'",
      ),
    ).toEqual([{ subject_type: "content_override", version: 1, changed_by: admin.userId }]);
    expect(await query(app.url, "SELECT action FROM audit_event")).toEqual([
      { action: "wording.changed" },
    ]);
  });

  it("is reset to the default, which keeps the history", async () => {
    await services.wording.change(admin, { target, version: 0, typed: { label: "Mine" } });
    await expect(services.wording.reset(admin, { target, version: 1 })).resolves.toEqual({
      outcome: "changed",
    });
    expect(await labelNow()).toBe(FIELD.wording.label);
    expect(
      await query(
        app.url,
        "SELECT version FROM content_history WHERE subject_type = 'content_override' ORDER BY version",
      ),
    ).toEqual([{ version: 1 }, { version: 2 }]);
  });

  it("is saved once when two Admins change the same wording from the same version", async () => {
    const results = await Promise.all(
      ["A", "B", "C"].map((label) =>
        services.wording.change(admin, { target, version: 0, typed: { label } }),
      ),
    );
    expect(results.map(({ outcome }) => outcome).sort()).toEqual(["changed", "stale", "stale"]);
    expect(await query(app.url, "SELECT version FROM content_override")).toEqual([{ version: 1 }]);
  });

  it("is refused to anyone but Admin, and changes nothing", async () => {
    const host: Actor = { ...admin, roles: ["host_member"] };
    await expect(
      services.wording.change(host, { target, version: 0, typed: { label: "Nope" } }),
    ).resolves.toEqual({ outcome: "denied" });
    expect(await query(app.url, "SELECT 1 FROM content_override")).toEqual([]);
    expect(await labelNow()).toBe(FIELD.wording.label);
  });
});
