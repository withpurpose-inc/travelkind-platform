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
    await database.write((session) =>
      session
        .update(placement)
        .set({ status: "archived" })
        .where(eq(placement.id, made.placement.id)),
    );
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
