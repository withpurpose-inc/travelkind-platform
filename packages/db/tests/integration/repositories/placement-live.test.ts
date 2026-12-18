// A placement is found live by its ID as by its address, and only while it is
// (docs/03 §2).
import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { createPlacementRepository } from "../../../src/repositories/placement";
import { placement } from "../../../src/schema/placement";
import { addPublishedPlacement } from "../schema/application-rows";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const placements = createPlacementRepository();

const takeDown = (id: string) =>
  database.write((session) =>
    session.update(placement).set({ status: "archived" }).where(eq(placement.id, id)),
  );

describe("a live placement", () => {
  it("is found by its ID and by its address, with the submission that was approved", async () => {
    const made = await database.write((session) => addPublishedPlacement(session));
    const byId = await database.run((context) => placements.findLive(context, made.placement.id));
    const bySlug = await database.run((context) =>
      placements.findPublished(context, made.placement.slug!),
    );
    expect(byId).toEqual(bySlug);
    expect(byId?.submission.id).toBe(made.submission.id);
  });

  it("is not found once it is taken down, or when it was never published", async () => {
    const made = await database.write((session) => addPublishedPlacement(session));
    await takeDown(made.placement.id);
    await expect(
      database.run((context) => placements.findLive(context, made.placement.id)),
    ).resolves.toBeUndefined();
    await expect(
      database.run((context) =>
        placements.findLive(context, "00000000-0000-4000-8000-000000000009"),
      ),
    ).resolves.toBeUndefined();
  });
});

describe("one submission", () => {
  it("is read by its ID, taken down or not, and is none for an ID that names no submission", async () => {
    const made = await database.write((session) => addPublishedPlacement(session));
    await takeDown(made.placement.id);
    const read = (id: string) => database.run((context) => placements.findSubmission(context, id));
    await expect(read(made.submission.id)).resolves.toMatchObject({
      id: made.submission.id,
      placementId: made.placement.id,
      answers: made.submission.answers,
    });
    await expect(read("00000000-0000-4000-8000-000000000009")).resolves.toBeUndefined();
  });
});

describe("placements read by their IDs", () => {
  const made = () => database.write((session) => addPublishedPlacement(session));
  const many = (scope: Parameters<typeof placements.findMany>[1], ids: string[]) =>
    database.run((context) => placements.findMany(context, scope, ids));

  it("are all that the scope reaches, among those named", async () => {
    const [one, other] = [await made(), await made()];
    // Another, not named, is not among them.
    await made();
    const ids = [one.placement.id, other.placement.id, "00000000-0000-4000-8000-000000000009"];
    const found = await many({ kind: "admin" }, ids);
    expect(found.map(({ id }) => id).sort()).toEqual([one.placement.id, other.placement.id].sort());
  });

  it("leave out those of another organisation, for a Host", async () => {
    const [one, other] = [await made(), await made()];
    const scope = { kind: "host", organisationId: one.placement.organisationId } as const;
    const found = await many(scope, [one.placement.id, other.placement.id]);
    expect(found.map(({ id }) => id)).toEqual([one.placement.id]);
  });

  it("are none when none is named", async () => {
    await expect(many({ kind: "admin" }, [])).resolves.toEqual([]);
  });
});
