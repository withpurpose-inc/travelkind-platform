// A Host's organisation saved through the services as the app has them: what it
// writes, and the message that tells them the details are complete (docs/05).
import { currentForm, type Actor } from "@travelkind/core";
import { createDatabase, createUserRepository } from "@travelkind/db";
import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mailMatching } from "../../../../tools/mail-catcher";
import { createTestApp } from "../../../../tools/test-app";
import { query } from "../../../../tools/test-database";
import { createServices, loadConfig, type Services } from "../../src";

const PATIENCE = { timeout: 15_000, interval: 200 };
const LINK = "https://app.example.test/host/organisation/review";
const form = currentForm("organisation_details");
const sections = form.sections.map(({ key }) => key);

const ANSWERS: Readonly<Record<string, string>> = {
  organisation_name: "Made-up Trust",
  country_or_region: "Elsewhere",
  main_contact: "A. Person, lead",
  contact_email: "lead@example.test",
};
// What every field signing needs is answered with, whatever its type.
const entries = Object.fromEntries(
  form.sections
    .flatMap(({ fields }) => fields)
    .filter(({ requiredFor }) => requiredFor === "signing")
    .map(({ key, type }) => [key, ANSWERS[key] ?? (type === "tick_box" ? "on" : "Something")]),
);

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services;
let actor: Actor;
let email: string;

beforeEach(async () => {
  app = await createTestApp();
  services = createServices(loadConfig(app.env), { report: () => {} });
  await services.startWorker();
  email = `tk-host-${randomBytes(6).toString("hex")}@example.test`;
  const database = createDatabase({ url: app.url, poolSize: 1 });
  try {
    const users = createUserRepository();
    const user = await database.transaction.run((context) => users.add(context, { email }));
    actor = { userId: user!.id, roles: ["host_member"], emailVerified: true };
  } finally {
    await database.close();
  }
});
afterEach(async () => {
  await services.close();
  await mailMatching(`to:"${email}"`).remove();
  await app.drop();
});

const save = (changes: object = {}) =>
  services.organisations.save(
    actor,
    { version: form.version, sections, entries, ...changes },
    LINK,
  );
const rows = () => query<{ status: string }>(app.url, "SELECT status FROM organisation");
const mails = () => mailMatching(`to:"${email}"`).caught();

describe("an organisation saved through the services", () => {
  it("is made by the first save, as a draft while the details are not complete", async () => {
    const result = await save({
      entries: { organisation_name: "Made-up Trust" },
      sections: [sections[0]],
    });
    expect(result).toMatchObject({ outcome: "saved", organisation: { status: "draft" } });
    expect(await rows()).toEqual([{ status: "draft" }]);
    await expect(services.organisations.own(actor)).resolves.toMatchObject({ outcome: "found" });
  });

  it("is ready to sign once complete, and the person is emailed the link, once", async () => {
    const first = await save();
    expect(first).toMatchObject({ outcome: "saved", organisation: { status: "ready_to_sign" } });
    await vi.waitFor(async () => expect(await mails()).toHaveLength(1), PATIENCE);
    const [mail] = await mails();
    expect(mail.Text).toContain(LINK);
    if (first.outcome !== "saved") throw new Error("not saved");
    await save({ organisationVersion: first.organisation.version });
    await new Promise((done) => setTimeout(done, 1500));
    expect(await mails()).toHaveLength(1);
  });

  it("is refused a save with a wrong answer, and one made from an older copy is stale", async () => {
    const refused = await save({ entries: { ...entries, contact_email: "nonsense" } });
    expect(refused).toMatchObject({ outcome: "refused" });
    expect(await rows()).toEqual([]);
    await save();
    await expect(save({ organisationVersion: 99 })).resolves.toEqual({ outcome: "stale" });
    await expect(save({ version: form.version + 1, organisationVersion: 1 })).resolves.toEqual({
      outcome: "other_version",
    });
  });

  it("is not made for someone who is not a Host", async () => {
    actor = { ...actor, roles: ["volunteer"] };
    await expect(save()).resolves.toEqual({ outcome: "denied" });
    expect(await rows()).toEqual([]);
  });

  it("is read by its member, and by Admin through its ID, but by no other Host", async () => {
    const saved = await save();
    if (saved.outcome !== "saved") throw new Error("not saved");
    const { id } = saved.organisation;
    await expect(services.organisations.read(actor, id)).resolves.toMatchObject({ id });
    const admin: Actor = {
      userId: "0".repeat(8) + "-0000-4000-8000-000000000000",
      roles: ["admin"],
      emailVerified: true,
    };
    await expect(services.organisations.read(admin, id)).resolves.toMatchObject({ id });
    const other: Actor = { ...actor, userId: "11111111-1111-4111-8111-111111111111" };
    await expect(services.organisations.read(other, id)).resolves.toBeUndefined();
  });
});

describe("signing the conditions through the services", () => {
  const admin: Actor = {
    userId: "11111111-1111-4111-8111-111111111111",
    roles: ["admin"],
    emailVerified: true,
  };
  const rowsOf = (table: string) =>
    query<{ n: number }>(app.url, `SELECT count(*)::int AS n FROM ${table}`);

  async function readyWithConditions() {
    // The Admin who makes the version is a person saved too.
    await query(
      app.url,
      `INSERT INTO "user" (id, email) VALUES ('${admin.userId}', 'admin-${email}')`,
    );
    const made = await services.organisations.conditions.make(admin, {
      label: "2030 v1",
      body: "Words <b>kept as text</b>.",
      isCurrent: true,
    });
    if (made.outcome !== "made") throw new Error("not made");
    await save();
    return made.version;
  }
  const sign = (id: string, changes: object = {}) =>
    services.organisations.sign(
      actor,
      { conditionsVersionId: id, signatoryName: "A. Person", acknowledged: true, ...changes },
      "https://app.example.test/host",
    );

  it("makes the organisation active, writes the signature, records it, and emails the Host", async () => {
    const version = await readyWithConditions();
    await expect(sign(version.id)).resolves.toMatchObject({
      outcome: "signed",
      organisation: { status: "active" },
    });
    expect(await rows()).toEqual([{ status: "active" }]);
    expect(await rowsOf("host_agreement")).toEqual([{ n: 1 }]);
    await expect(services.organisations.signature(actor)).resolves.toMatchObject({
      signatoryName: "A. Person",
      conditionsLabel: "2030 v1",
    });
    await vi.waitFor(async () => {
      const found = await mails();
      expect(found.some(({ Text }) => Text.includes("https://app.example.test/host"))).toBe(true);
    }, PATIENCE);
  });

  it("is a no-op the second time, and when two are sent at once", async () => {
    const version = await readyWithConditions();
    const answers = await Promise.all([sign(version.id), sign(version.id), sign(version.id)]);
    expect(answers.filter(({ outcome }) => outcome === "signed")).toHaveLength(1);
    expect(answers.filter(({ outcome }) => outcome === "already_active")).toHaveLength(2);
    expect(await rowsOf("host_agreement")).toEqual([{ n: 1 }]);
  });

  it("is refused for a version that is no longer the current one, and for no name or tick", async () => {
    const old = await readyWithConditions();
    await services.organisations.conditions.make(admin, {
      label: "2031",
      body: "New.",
      isCurrent: true,
    });
    await expect(sign(old.id)).resolves.toEqual({ outcome: "not_current" });
    const current = await services.organisations.toSign(actor);
    if (!current) throw new Error("no current version");
    await expect(sign(current.id, { signatoryName: " " })).resolves.toEqual({
      outcome: "invalid",
      field: "signatory",
    });
    await expect(sign(current.id, { acknowledged: false })).resolves.toEqual({
      outcome: "invalid",
      field: "acknowledged",
    });
    expect(await rows()).toEqual([{ status: "ready_to_sign" }]);
    expect(await rowsOf("host_agreement")).toEqual([{ n: 0 }]);
  });
});
