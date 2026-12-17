// Applications as the database keeps them: what each scope reaches, and what a
// stale write or a sent application cannot do (docs/03 §3).
import { StaleWriteError, type ApplicationScope } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import {
  database,
  applications,
  ADMIN,
  SENT,
  person,
  find,
  list,
  world,
} from "./application-world";
import { addApplication, addPublishedPlacement } from "../schema/application-rows";

describe("making an application", () => {
  it("is a draft with no answers, which is given back as it was saved", async () => {
    const volunteerId = await person("volunteer");
    const { placement, submission } = await database.write((session) =>
      addPublishedPlacement(session),
    );
    const made = await database.run((context) =>
      applications.create(context, {
        placementId: placement.id,
        volunteerId,
        placementSubmissionId: submission.id,
        formVersion: 3,
      }),
    );
    expect(made).toMatchObject({
      status: "draft",
      answers: {},
      formVersion: 3,
      version: 1,
      volunteerId,
      placementSubmissionId: submission.id,
      submittedAt: undefined,
      decisionMessage: undefined,
    });
    await expect(find({ kind: "volunteer", userId: volunteerId }, made!.id)).resolves.toEqual(made);
  });

  it("is made once for a Volunteer and a placement: the second is nothing", async () => {
    const volunteerId = await person("volunteer");
    const { placement, submission } = await database.write((session) =>
      addPublishedPlacement(session),
    );
    const values = {
      placementId: placement.id,
      volunteerId,
      placementSubmissionId: submission.id,
      formVersion: 1,
    };
    const first = await database.run((context) => applications.create(context, values));
    const second = await database.run((context) => applications.create(context, values));
    expect(first).toBeDefined();
    expect(second).toBeUndefined();
    const other = await person("other");
    await expect(
      database.run((context) => applications.create(context, { ...values, volunteerId: other })),
    ).resolves.toBeDefined();
  });
});

describe("what each scope reaches", () => {
  it("lets a Volunteer find their own, a draft or not, and no one else's", async () => {
    const { first, second, sent, draft } = await world();
    await expect(find({ kind: "volunteer", userId: first }, sent.id)).resolves.toMatchObject({
      id: sent.id,
    });
    await expect(find({ kind: "volunteer", userId: second }, draft.id)).resolves.toMatchObject({
      id: draft.id,
    });
    await expect(find({ kind: "volunteer", userId: first }, draft.id)).resolves.toBeUndefined();
    await expect(find({ kind: "volunteer", userId: second }, sent.id)).resolves.toBeUndefined();
  });

  it("lets the Host of the placement find what was sent, and never a draft", async () => {
    const { ours, sent, draft } = await world();
    await expect(find(ours, sent.id)).resolves.toMatchObject({
      id: sent.id,
      answers: sent.answers,
    });
    await expect(find(ours, draft.id)).resolves.toBeUndefined();
  });

  it("keeps another organisation's Host from every application to a placement", async () => {
    const { theirs, sent, draft, placement } = await world();
    await expect(find(theirs, sent.id)).resolves.toBeUndefined();
    await expect(find(theirs, draft.id)).resolves.toBeUndefined();
    await expect(list(theirs)).resolves.toEqual([]);
    await expect(list(theirs, { placementId: placement.id })).resolves.toEqual([]);
  });

  it("lets Admin find what was sent, and never a draft", async () => {
    const { sent, draft } = await world();
    await expect(find(ADMIN, sent.id)).resolves.toMatchObject({ id: sent.id });
    await expect(find(ADMIN, draft.id)).resolves.toBeUndefined();
  });

  it("lists what the scope reaches, the latest changed first", async () => {
    const { first, second, ours, sent, draft } = await world();
    expect((await list({ kind: "volunteer", userId: first })).map(({ id }) => id)).toEqual([
      sent.id,
    ]);
    expect((await list({ kind: "volunteer", userId: second })).map(({ id }) => id)).toEqual([
      draft.id,
    ]);
    expect((await list(ours)).map(({ id }) => id)).toEqual([sent.id]);
    expect((await list(ADMIN)).map(({ id }) => id)).toEqual([sent.id]);
  });

  it("lists by status and by placement, and a page at a time", async () => {
    const { first, ours, sent, placement } = await world();
    const later = await database.write(async (session) => {
      const other = await addPublishedPlacement(session);
      return addApplication(session, {
        volunteerId: first,
        placementId: other.placement.id,
        placementSubmissionId: other.submission.id,
        ...SENT,
        status: "selected",
        decisionMessage: "[Yes]",
      });
    });
    const mine = { kind: "volunteer", userId: first } as const;
    expect((await list(mine, { placementId: placement.id })).map(({ id }) => id)).toEqual([
      sent.id,
    ]);
    const selected = await database.run((context) =>
      applications.list(context, mine, { statuses: ["selected"], limit: 50, offset: 0 }),
    );
    expect(selected.map(({ id }) => id)).toEqual([later.id]);
    const page = await database.run((context) =>
      applications.list(context, mine, { limit: 1, offset: 1 }),
    );
    expect(page).toHaveLength(1);
    expect(page[0].id).not.toBe(later.id);
    expect(await list(ours)).toHaveLength(1);
  });

  it("counts by status within the scope", async () => {
    const { first, second, ours } = await world();
    const count = (scope: ApplicationScope) =>
      database.run((context) => applications.countByStatus(context, scope));
    await expect(count({ kind: "volunteer", userId: first })).resolves.toEqual({ submitted: 1 });
    await expect(count({ kind: "volunteer", userId: second })).resolves.toEqual({ draft: 1 });
    await expect(count(ours)).resolves.toEqual({ submitted: 1 });
    await expect(count(ADMIN)).resolves.toEqual({ submitted: 1 });
  });
});

describe("counting by placement", () => {
  it("counts each placement's by status, within the scope and without drafts", async () => {
    const { first, second, placement, ours, theirs } = await world();
    const other = await database.write(async (session) => {
      const made = await addPublishedPlacement(session);
      const target = {
        placementId: made.placement.id,
        placementSubmissionId: made.submission.id,
      };
      await addApplication(session, { volunteerId: first, ...target, ...SENT, status: "selected" });
      await addApplication(session, {
        volunteerId: second,
        ...target,
        ...SENT,
        status: "withdrawn",
      });
      return made.placement;
    });
    const byPlacement = <Tally extends { placementId: string }>(tallies: ReadonlyArray<Tally>) =>
      [...tallies].sort((a, b) => a.placementId.localeCompare(b.placementId));
    const tally = async (scope: ApplicationScope) =>
      byPlacement(await database.run((context) => applications.countByPlacement(context, scope)));
    const one = { placementId: placement.id, counts: { submitted: 1 } };
    const two = { placementId: other.id, counts: { selected: 1, withdrawn: 1 } };
    // The draft to the first placement is in neither the count nor the Host's.
    await expect(tally(ADMIN)).resolves.toEqual(byPlacement<typeof one | typeof two>([one, two]));
    await expect(tally(ours)).resolves.toEqual([one]);
    await expect(tally(theirs)).resolves.toEqual([]);
  });
});

describe("counting several statuses", () => {
  it("gives every status the scope reaches, with how many of each", async () => {
    const { first, sent } = await world();
    await database.write(async (session) => {
      const other = await addPublishedPlacement(session);
      const target = {
        placementId: other.placement.id,
        placementSubmissionId: other.submission.id,
      };
      await addApplication(session, { volunteerId: first, ...target, ...SENT, status: "selected" });
    });
    await expect(
      database.run((context) =>
        applications.countByStatus(context, { kind: "volunteer", userId: first }),
      ),
    ).resolves.toEqual({ submitted: 1, selected: 1 });
    expect(sent.status).toBe("submitted");
  });
});

describe("changing an application", () => {
  it("writes the change, moves the version, and gives back what was written", async () => {
    const { first, sent } = await world();
    const read = (await find({ kind: "volunteer", userId: first }, sent.id))!;
    const decidedAt = new Date("2030-03-01T00:00:00Z");
    const changed = await database.run((context) =>
      applications.update(context, read, {
        status: "selected",
        decisionMessage: "Welcome",
        hostDecidedAt: decidedAt,
        formVersion: 4,
        answers: { name: "Changed" },
      }),
    );
    expect(changed).toMatchObject({
      status: "selected",
      decisionMessage: "Welcome",
      hostDecidedAt: decidedAt,
      formVersion: 4,
      answers: { name: "Changed" },
      version: read.version + 1,
    });
    expect(changed.updatedAt.getTime()).toBeGreaterThanOrEqual(read.updatedAt.getTime());
  });

  it("is refused when the application changed after it was read, and changes nothing", async () => {
    const { first, sent } = await world();
    const read = (await find({ kind: "volunteer", userId: first }, sent.id))!;
    await database.run((context) =>
      applications.update(context, read, { status: "withdrawn", volunteerDecidedAt: new Date() }),
    );
    await expect(
      database.run((context) => applications.update(context, read, { status: "selected" })),
    ).rejects.toBeInstanceOf(StaleWriteError);
    const now = await find({ kind: "volunteer", userId: first }, sent.id);
    expect(now?.status).toBe("withdrawn");
  });

  it("lets only one of two writes at once through", async () => {
    const { first, sent } = await world();
    const read = (await find({ kind: "volunteer", userId: first }, sent.id))!;
    const results = await Promise.allSettled([
      database.run((context) =>
        applications.update(context, read, { status: "selected", decisionMessage: "x" }),
      ),
      database.run((context) =>
        applications.update(context, read, {
          status: "withdrawn",
          volunteerDecidedAt: new Date(),
        }),
      ),
    ]);
    expect(results.map(({ status }) => status).sort()).toEqual(["fulfilled", "rejected"]);
  });
});

describe("throwing a draft away", () => {
  it("removes it, and lets the Volunteer start again", async () => {
    const { second, draft, placement } = await world();
    const read = (await find({ kind: "volunteer", userId: second }, draft.id))!;
    await database.run((context) => applications.discard(context, read));
    await expect(find({ kind: "volunteer", userId: second }, draft.id)).resolves.toBeUndefined();
    const made = await database.run((context) =>
      applications.create(context, {
        placementId: placement.id,
        volunteerId: second,
        placementSubmissionId: draft.placementSubmissionId,
        formVersion: 1,
      }),
    );
    expect(made).toBeDefined();
  });

  it("is refused for a draft changed since it was read, and for one that was sent", async () => {
    const { first, second, sent, draft } = await world();
    const read = (await find({ kind: "volunteer", userId: second }, draft.id))!;
    await database.run((context) =>
      applications.update(context, read, { answers: { name: "Changed" } }),
    );
    await expect(
      database.run((context) => applications.discard(context, read)),
    ).rejects.toBeInstanceOf(StaleWriteError);
    const sentRead = (await find({ kind: "volunteer", userId: first }, sent.id))!;
    await expect(
      database.run((context) => applications.discard(context, sentRead)),
    ).rejects.toBeInstanceOf(StaleWriteError);
    await expect(find({ kind: "volunteer", userId: first }, sent.id)).resolves.toBeDefined();
  });
});
