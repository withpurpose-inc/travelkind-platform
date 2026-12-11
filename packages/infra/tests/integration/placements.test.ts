// Placements through the services as the app has them (docs/03 §2).
import type { PlacementStatus } from "@travelkind/core";
import { createDatabase, createPlacementRepository } from "@travelkind/db";
import { describe, expect, it } from "vitest";
import {
  SAID,
  admin,
  app,
  create,
  current,
  form,
  host,
  otherHost,
  rows,
  sent,
  services,
  shown,
  submitted,
  useServices,
} from "./placements-fixture";

useServices();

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

describe("a published placement taken up again, through the services", () => {
  const approved = { message: "", note: "" };

  // Published, then taken up again and changed, and waiting for a decision.
  async function revised() {
    const id = await submitted("Live title");
    await services.placements.review.approveAndPublish(admin, await shown(id), approved);
    const { slug } = (await current(id)).placement;
    const started = await services.placements.startRevision(host, await shown(id));
    await services.placements.save(host, await shown(id), sent({ title: "Changed title" }));
    await services.placements.submit(host, await shown(id));
    return { id, slug: slug!, started };
  }

  it("stays live as it was while the Host changes it, and is replaced when the change is approved", async () => {
    const { review } = services.placements;
    const { id, slug, started } = await revised();
    const live = async () => (await services.placements.published(slug, form))?.answers.title;
    expect(started).toMatchObject({ outcome: "saved", placement: { status: "draft", slug } });
    // Waiting for a decision, the old one is what anyone reads.
    expect(await live()).toBe("Live title");
    await review.approveAndPublish(admin, await shown(id), approved);

    const { placement, submissions } = await current(id);
    expect(placement).toMatchObject({ status: "published", slug });
    expect(placement.publishedSubmissionId).toBe(submissions[0].id);
    expect(await live()).toBe("Changed title");
    expect(submissions.map(({ answers }) => answers.title)).toEqual([
      "Changed title",
      "Live title",
    ]);
  });

  it("can be taken down by an Admin while the revision is waiting, and is then not read", async () => {
    const { id, slug } = await revised();
    await expect(services.placements.review.archive(admin, await shown(id))).resolves.toMatchObject(
      {
        placement: { status: "archived" },
      },
    );
    expect(await services.placements.published(slug, form)).toBeUndefined();
  });

  it("is found in the queue while the Host changes it as a draft, and not one that was never live", async () => {
    const { review } = services.placements;
    const live = await submitted("Live title");
    await review.approveAndPublish(admin, await shown(live), approved);
    await services.placements.startRevision(host, await shown(live));
    const { id: never } = await create();
    expect((await current(live)).placement.status).toBe("draft");
    const ids = async (status?: PlacementStatus) =>
      (await services.placements.queue(admin, 1, status))?.items.map((one) => one.id);
    expect(await ids()).toEqual([live]);
    expect(await ids()).not.toContain(never);
    expect(await ids("draft")).toEqual([]);
    expect(await ids("published")).toEqual([]);
    // Taken down, it is the archived one.
    await review.archive(admin, await shown(live));
    expect(await ids("archived")).toEqual([live]);
  });

  it("is listed as live, besides the statuses asked for, only until it is taken down", async () => {
    const { review } = services.placements;
    const revising = await submitted("Revising");
    const takenDown = await submitted("Taken down");
    for (const id of [revising, takenDown]) {
      await review.approveAndPublish(admin, await shown(id), approved);
    }
    await services.placements.startRevision(host, await shown(revising));
    await review.archive(admin, await shown(takenDown));
    await create();
    const database = createDatabase({ url: app.url, poolSize: 1 });
    const placements = createPlacementRepository();
    const listed = (query: { statuses: PlacementStatus[]; alsoLive?: boolean }) =>
      database.transaction.run(async (context) =>
        (await placements.list(context, { kind: "admin" }, { ...query, limit: 10, offset: 0 })).map(
          ({ id }) => id,
        ),
      );
    try {
      await expect(listed({ statuses: ["submitted"], alsoLive: true })).resolves.toEqual([
        revising,
      ]);
      await expect(listed({ statuses: ["submitted"] })).resolves.toEqual([]);
      await expect(listed({ statuses: ["archived"], alsoLive: true })).resolves.toEqual([
        takenDown,
        revising,
      ]);
    } finally {
      await database.close();
    }
  });

  it("is refused by the database when it is a draft that has sent something and was never published", async () => {
    const id = await submitted("Never live");
    await expect(rows(`UPDATE placement SET status = 'draft' WHERE id = '${id}'`)).rejects.toThrow(
      /placement_submitted_unless_draft/,
    );
  });
});
