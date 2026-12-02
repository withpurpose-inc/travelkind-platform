// Seeding a real database, and the command a developer or a deployment runs to do
// it (docs/07, M0).
import { currentForm, defaultEmailBlocks, statusFor, type Answers } from "@travelkind/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tools/test-app";
import { otherConnections, query } from "../../../../tools/test-database";
import { createServices, loadConfig, seedDatabase } from "../../src";

let app: Awaited<ReturnType<typeof createTestApp>>;

beforeEach(async () => {
  app = await createTestApp();
});
afterEach(async () => {
  await app.drop();
});

// Every table the app owns.
const TABLES = [
  "user",
  "auth_identity",
  "user_role",
  "auth_user",
  "auth_session",
  "auth_account",
  "auth_verification",
  "auth_two_factor",
  "audit_event",
  "notification",
  "content_block",
  "content_override",
  "content_history",
  "conditions_version",
  "organisation",
  "host_agreement",
  "field_set",
  "rate_limit",
] as const;

// Everything saved, table by table.
async function saved() {
  const tables = await Promise.all(
    TABLES.map(async (table) => {
      const rows = await query<{ row: string }>(
        app.url,
        `SELECT to_jsonb(t)::text AS row FROM "${table}" t ORDER BY 1`,
      );
      return [table, rows.map(({ row }) => row)] as const;
    }),
  );
  return Object.fromEntries(tables);
}

const people = () =>
  query<{ id: string; email: string; name: string; role: string }>(
    app.url,
    `SELECT u.id, u.email, u.name, r.role FROM "user" u
     LEFT JOIN user_role r ON r.user_id = u.id ORDER BY u.email`,
  );

const seed = () => seedDatabase(loadConfig(app.env));

describe("a seeded database", () => {
  it("holds one person for each role", async () => {
    await seed();
    expect((await people()).map(({ role }) => role).sort()).toEqual([
      "admin",
      "host_member",
      "volunteer",
    ]);
  });

  it("holds nothing that could be taken for real", async () => {
    await seed();
    for (const { email, name } of await people()) {
      // A domain nothing can be delivered to.
      expect(email).toMatch(/^seed\.[a-z]+@example\.test$/);
      expect(name).toMatch(/^\[Fictional\] /);
    }
    const words = await query<{ words: string }>(
      app.url,
      `SELECT body AS words FROM content_block
       UNION ALL SELECT label FROM content_override`,
    );
    // The release step's wording, and the seed's block and override.
    expect(words).toHaveLength(defaultEmailBlocks().length + 2);
    for (const { words: each } of words) expect(each).toMatch(/^\[.*TravelKind to supply.*\]$/);
    const sent = await query<{ recipient_email: string }>(
      app.url,
      "SELECT recipient_email FROM notification",
    );
    for (const { recipient_email: to } of sent) expect(to).toMatch(/@example\.test$/);
  });

  it("shows each way a message can end, and leaves none waiting to be sent", async () => {
    await seed();
    const messages = await query(
      app.url,
      `SELECT status, provider, sent_at IS NOT NULL AS sent FROM notification ORDER BY status`,
    );
    expect(messages).toEqual([
      { status: "failed", provider: null, sent: false },
      { status: "sent", provider: "seed", sent: true },
      { status: "suppressed", provider: null, sent: false },
    ]);
    expect(await app.jobs()).toEqual([]);
    const services = createServices(loadConfig(app.env), { report: () => {} });
    await expect(services.health.isDelivering()).resolves.toBe(true);
    await services.close();
  });

  it("notes in the history that each person was added", async () => {
    await seed();
    const history = await query<{ entity_id: string; actor_role: string }>(
      app.url,
      "SELECT entity_id, actor_role FROM audit_event ORDER BY entity_id",
    );
    expect(history.map(({ actor_role }) => actor_role)).toEqual(["system", "system", "system"]);
    expect(history.map(({ entity_id }) => entity_id)).toEqual(
      (await people()).map(({ id }) => id).sort(),
    );
  });

  // A person is linked to the sign-in provider when they sign in, and form
  // versions come with the release.
  it("fills only what it can honestly make up", async () => {
    const released = await saved();
    await seed();
    const tables = await saved();
    expect(tables.auth_identity).toEqual([]);
    expect(tables.auth_user).toEqual([]);
    expect(tables.field_set).toEqual(released.field_set);
    expect(tables.rate_limit).toEqual([]);
  });

  it("joins a person already saved under one of its addresses, as they are", async () => {
    const [own] = await query<{ id: string }>(
      app.url,
      `INSERT INTO "user" (email, name) VALUES ('seed.volunteer@example.test', 'Made by hand')
       RETURNING id`,
    );
    await seed();
    const found = await people();
    expect(found).toHaveLength(3);
    expect(found).toContainEqual({
      id: own.id,
      email: "seed.volunteer@example.test",
      name: "Made by hand",
      role: "volunteer",
    });
    // The history says only what happened: the other two were added.
    const history = await query<{ entity_id: string }>(
      app.url,
      "SELECT entity_id FROM audit_event",
    );
    const added = found.map(({ id }) => id).filter((id) => id !== own.id);
    expect(history.map(({ entity_id }) => entity_id).sort()).toEqual(added.sort());
  });

  it("adds back a person who was removed, keeping the history as it was", async () => {
    await seed();
    const history = (await saved()).audit_event;
    await query(app.url, "DELETE FROM user_role WHERE role = 'admin'");
    await query(app.url, `DELETE FROM "user" WHERE email = 'seed.admin@example.test'`);
    await seed();
    expect(await people()).toHaveLength(3);
    expect((await saved()).audit_event).toEqual(history);
  });

  it("is left with no connection open to it", async () => {
    await seed();
    // Well before an idle connection would close by itself.
    await vi.waitFor(async () => expect(await otherConnections(app.url)).toEqual([]), 3000);
  });

  it("is left with nothing half done when a table can't be filled", async () => {
    await query(app.url, "DROP TABLE content_override");
    await expect(seed()).rejects.toThrow();
    expect(await query(app.url, `SELECT 1 FROM "user"`)).toEqual([]);
  });
});

describe("the seed command", () => {
  it.each(["local", "ci"])("fills an empty %s database, and says so", async (APP_ENV) => {
    await expect(app.seed({ APP_ENV })).resolves.toMatchObject({
      stdout: expect.stringContaining("fictional records are in place"),
    });
    expect(await people()).toHaveLength(3);
  });

  // Each run is a process of its own, as when an operator runs it again.
  it("changes nothing when it is run again", async () => {
    await app.seed();
    const first = await saved();
    await app.seed();
    expect(await saved()).toEqual(first);
  });

  // The second run is in this process, so each run works out the IDs for itself.
  it("adds no second person for one whose address has been changed since", async () => {
    await app.seed();
    await query(
      app.url,
      `UPDATE "user" SET email = 'moved@example.test' WHERE email = 'seed.admin@example.test'`,
    );
    const before = await saved();
    await seed();
    expect(await saved()).toEqual(before);
  });

  it("refuses a production database, writing nothing", async () => {
    const empty = await saved();
    // Settings that production accepts, so that only the refusal can stop it.
    const production = app.seed({
      APP_ENV: "production",
      APP_URL: "https://app.example.test",
      AUTH_SECRET: "a-production-secret-of-32-characters",
      DATABASE_URL: `${app.url}?sslmode=require`,
      SMTP_USER: "mailer",
      SMTP_PASSWORD: "smtp-pass",
      EMAIL_ALLOWED_RECIPIENTS: "",
    });
    await expect(production).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("A production database is never seeded"),
    });
    expect(await saved()).toEqual(empty);
  });

  it("says why it failed, as a log line, and ends in failure", async () => {
    await query(app.url, "DROP TABLE content_override");
    await expect(app.seed()).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/^\{.*"level":"error".*content_override/),
    });
  });
});

describe("the conditions a seeded database holds", () => {
  const versions = () =>
    query<{ label: string; is_current: boolean }>(
      app.url,
      "SELECT label, is_current FROM conditions_version",
    );

  it("are one placeholder version, which is current, and no more however often it is seeded", async () => {
    await seed();
    await seed();
    const found = await versions();
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ is_current: true });
    expect(found[0].label).toContain("TravelKind to supply");
  });

  it("leave a current version that was made already as it is", async () => {
    await query(
      app.url,
      "INSERT INTO conditions_version (label, body_markdown, is_current) VALUES ('Real', 'Words', true)",
    );
    await seed();
    expect(await versions()).toEqual([{ label: "Real", is_current: true }]);
  });
});

describe("the organisations a seeded database holds", () => {
  it("are one fictional one in each status, the active one signed for, and no more however often", async () => {
    await seed();
    await seed();
    const found = await query<{ status: string; name: string }>(
      app.url,
      "SELECT status, details->>'organisation_name' AS name FROM organisation ORDER BY status",
    );
    expect(found).toEqual([
      { status: "active", name: "[Fictional] Active Trust" },
      { status: "draft", name: "[Fictional] Draft Trust" },
      { status: "ready_to_sign", name: "[Fictional] Ready Trust" },
    ]);
    const signatures = await query<{ n: number }>(
      app.url,
      "SELECT count(*)::int AS n FROM host_agreement",
    );
    expect(signatures).toEqual([{ n: 1 }]);
  });

  it("agree with the form: what a release works out for each is the status it has", async () => {
    await seed();
    const form = currentForm("organisation_details");
    const found = await query<{ status: string; details: Answers }>(
      app.url,
      "SELECT status, details FROM organisation",
    );
    expect(found).toHaveLength(3);
    for (const { status, details } of found) {
      expect(statusFor(form, details)).toBe(status === "draft" ? "draft" : "ready_to_sign");
    }
  });
});
