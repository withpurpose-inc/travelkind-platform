// Placements through the services as the app has them (docs/03 §2).
import { currentForm, type Actor, type Role } from "@travelkind/core";
import {
  createDatabase,
  createOrganisationRepository,
  createPlacementRepository,
  createUserRepository,
} from "@travelkind/db";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createTestApp } from "../../../../tools/test-app";
import { requiredAnswers } from "../../../../tools/required-answers";
import { query } from "../../../../tools/test-database";
import { createServices, loadConfig, type Services } from "../../src";

const form = currentForm("placement");
const sections = form.sections.map(({ key }) => key);
const entries = requiredAnswers(form);
const sent = (changes: Record<string, string> = {}) => ({
  version: form.version,
  sections,
  entries: { ...entries, ...changes },
});
const SAID = { message: "[Message]", note: "[Note]" };

let app: Awaited<ReturnType<typeof createTestApp>>;
let services: Services;
let host: Actor;
let otherHost: Actor;
let admin: Actor;

// People, and an active organisation for each Host.
async function people() {
  const database = createDatabase({ url: app.url, poolSize: 1 });
  const users = createUserRepository();
  const organisations = createOrganisationRepository();
  const person = (name: string, role: Role, organisation = false) =>
    database.transaction.run(async (context): Promise<Actor> => {
      const user = await users.add(context, { email: `${name}@example.test` });
      const userId = user!.id;
      if (organisation) {
        const made = await organisations.create(context, userId, {
          status: "ready_to_sign",
          details: {},
          detailsFormVersion: 1,
        });
        await organisations.activate(context, made);
      }
      return { userId, roles: [role], emailVerified: true };
    });
  try {
    host = await person("host", "host_member", true);
    otherHost = await person("other", "host_member", true);
    admin = await person("admin", "admin");
    await database.transaction.run((context) => users.grantRole(context, admin.userId, "admin"));
  } finally {
    await database.close();
  }
}

beforeEach(async () => {
  app = await createTestApp();
  services = createServices(loadConfig(app.env), { report: () => {} });
  await people();
});
afterEach(async () => {
  await services.close();
  await app.drop();
});

const rows = <Row extends object = Record<string, string>>(sql: string) => query<Row>(app.url, sql);

async function current(id: string) {
  const record = await services.placements.forReview(admin, id);
  return record!;
}
const shown = async (id: string) => ({
  id,
  recordVersion: (await current(id)).placement.version,
});

async function create(actor = host) {
  const made = await services.placements.create(actor);
  if (made.outcome !== "saved") throw new Error(made.outcome);
  return made.placement;
}

async function submitted(title = "Made-up placement") {
  const { id } = await create();
  await services.placements.save(host, await shown(id), sent({ title }));
  await services.placements.submit(host, await shown(id));
  return id;
}

describe("a placement through the services", () => {
  it("goes from draft through a request for changes to published, then archived", async () => {
    const { review } = services.placements;
    const id = await submitted("First title");
    await review.saveNote(admin, await shown(id), SAID);
    await review.requestChanges(admin, await shown(id), SAID);
    await services.placements.save(host, await shown(id), sent({ title: "Second title" }));
    await services.placements.submit(host, await shown(id));
    await review.approveAndPublish(admin, await shown(id), { message: "", note: "" });

    const { placement, submissions } = await current(id);
    expect(placement).toMatchObject({
      status: "published",
      slug: `second-title-${placement.number}`,
      publishedSubmissionId: submissions[0].id,
      currentSubmissionId: submissions[0].id,
    });
    expect(submissions.map(({ answers, decision }) => [answers.title, decision])).toEqual([
      ["Second title", "approved"],
      ["First title", "changes_requested"],
    ]);
    expect(submissions[1]).toMatchObject({ messageToHost: "[Message]", internalNote: "[Note]" });
    expect(submissions[0].messageToHost).toBeUndefined();

    const mine = await services.placements.own(host, id);
    expect(JSON.stringify(mine)).not.toContain("[Note]");

    await expect(review.archive(admin, await shown(id))).resolves.toMatchObject({
      placement: { status: "archived", slug: placement.slug },
    });
    const events = await rows<{ action: string; status: string }>(
      `SELECT action, after->>'status' AS status FROM audit_event
       WHERE entity_type = 'placement' ORDER BY at`,
    );
    expect(events.map(({ status }) => status)).toEqual([
      "draft",
      "submitted",
      "under_review",
      "changes_requested",
      "submitted",
      "published",
      "archived",
    ]);
  });

  it("keeps each organisation's placements to itself", async () => {
    const mine = await create(host);
    const theirs = await create(otherHost);
    const listed = await services.placements.listOwn(host, 1);
    expect(listed?.items.map(({ id }) => id)).toEqual([mine.id]);
    await expect(services.placements.own(host, theirs.id)).resolves.toBeUndefined();
    await expect(services.placements.save(host, await shown(theirs.id), sent())).resolves.toEqual({
      outcome: "none",
    });
  });

  it("gives a placement's submissions only within the scope asked", async () => {
    const id = await submitted();
    const { placement } = await current(id);
    const { placement: theirs } = await current((await create(otherHost)).id);
    const database = createDatabase({ url: app.url, poolSize: 1 });
    const placements = createPlacementRepository();
    const of = (organisationId: string) =>
      database.transaction.run((context) =>
        placements.submissionsOf(context, { kind: "host", organisationId }, id),
      );
    try {
      await expect(of(placement.organisationId)).resolves.toHaveLength(1);
      await expect(of(theirs.organisationId)).resolves.toEqual([]);
    } finally {
      await database.close();
    }
  });

  it("counts an organisation's own placements by status", async () => {
    await submitted();
    await create();
    await create(otherHost);
    await expect(services.placements.countOwn(host)).resolves.toEqual({
      draft: 1,
      submitted: 1,
    });
  });

  it("lists the latest changed first", async () => {
    const first = await create();
    const second = await create();
    const ids = async () => (await services.placements.listOwn(host, 1))?.items.map(({ id }) => id);
    await expect(ids()).resolves.toEqual([second.id, first.id]);
    await services.placements.save(host, await shown(first.id), sent());
    await expect(ids()).resolves.toEqual([first.id, second.id]);
  });

  it("queues what was submitted, never a draft", async () => {
    await create();
    const id = await submitted();
    const queue = await services.placements.queue(admin, 1);
    expect(queue?.items.map((one) => one.id)).toEqual([id]);
    const archived = await services.placements.queue(admin, 1, "archived");
    expect(archived?.items).toEqual([]);
    await expect(services.placements.queue(admin, 1, "draft")).resolves.toMatchObject({
      items: [],
    });
  });

  it("numbers placements made at once without a collision", async () => {
    const made = await Promise.all(
      Array.from({ length: 8 }, (_, at) => create(at % 2 ? host : otherHost)),
    );
    expect(new Set(made.map(({ number }) => number)).size).toBe(8);
  });

  it("takes one of two saves made from the same page", async () => {
    const { id } = await create();
    const page = await shown(id);
    const results = await Promise.all(
      ["One", "Two"].map((title) => services.placements.save(host, page, sent({ title }))),
    );
    expect(results.map(({ outcome }) => outcome).sort()).toEqual(["saved", "stale"]);
  });

  it("tells the Host and the Admin of a submission, with the sending jobs", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    const links = { host_member: "https://app.test/host", admin: "https://app.test/admin" };
    await services.placements.submit(host, await shown(id), links);
    await expect(
      rows(
        `SELECT recipient_email, role, purpose, data->>'link' AS link FROM notification
         WHERE event_type = 'placement.submitted' ORDER BY recipient_email`,
      ),
    ).resolves.toEqual([
      {
        recipient_email: "admin@example.test",
        role: "admin",
        purpose: "action",
        link: links.admin,
      },
      {
        recipient_email: "host@example.test",
        role: "host_member",
        purpose: "information",
        link: links.host_member,
      },
    ]);
  });

  it("tells the Host who submitted it, when changes are asked for, and no one of other decisions", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    await services.placements.submit(host, await shown(id));
    const told = () =>
      rows(
        `SELECT recipient_email, purpose, data->>'link' AS link FROM notification
         WHERE event_type = 'placement.changes_requested'`,
      );
    await services.placements.review.saveNote(admin, await shown(id), SAID, "https://app.test/p");
    expect(await told()).toEqual([]);
    await services.placements.review.requestChanges(
      admin,
      await shown(id),
      SAID,
      "https://app.test/p",
    );
    expect(await told()).toEqual([
      { recipient_email: "host@example.test", purpose: "action", link: "https://app.test/p" },
    ]);
  });

  it("counts the queue for an Admin, and names the organisations in it", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    await services.placements.submit(host, await shown(id));
    await create(otherHost);
    await expect(services.placements.countQueue(admin)).resolves.toEqual({
      draft: 1,
      submitted: 1,
    });
    await expect(services.placements.countQueue(host)).resolves.toBeUndefined();
    const placed = (await current(id)).placement;
    const named = await services.directory.organisations.named(admin, [placed.organisationId]);
    expect(named?.map(({ id: own }) => own)).toEqual([placed.organisationId]);
  });

  it("reads the fee note as written, or as a database starts with it", async () => {
    await expect(services.placements.feeNote()).resolves.toContain("TravelKind to supply");
    await rows(`UPDATE content_block SET body = 'Written' WHERE key = 'placement.volunteer_fee'`);
    await expect(services.placements.feeNote()).resolves.toBe("Written");
  });

  it("keeps one submission of two sent at once", async () => {
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent());
    const page = await shown(id);
    const results = await Promise.all([
      services.placements.submit(host, page),
      services.placements.submit(host, page),
    ]);
    const outcomes = results.map(({ outcome }) => outcome);
    expect(outcomes.filter((outcome) => outcome === "submitted")).toHaveLength(1);
    // The other is out of date if it read before the first was saved, and
    // locked if after.
    expect(["stale", "locked"]).toContain(outcomes.find((outcome) => outcome !== "submitted"));
    await expect(rows("SELECT id FROM placement_submission")).resolves.toHaveLength(1);
  });
});
