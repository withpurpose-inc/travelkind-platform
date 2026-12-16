// Bookmarks as the database keeps them (docs/03 §3).
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createPlacementRepository } from "../../../src/repositories/placement";
import { createSavedPlacementRepository } from "../../../src/repositories/saved-placement";
import { placement } from "../../../src/schema/placement";
import { addPublishedPlacement } from "../schema/application-rows";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const saved = createSavedPlacementRepository();
const placements = createPlacementRepository();
const WINDOW = { limit: 20, offset: 0 };

const published = async () =>
  (await database.write((session) => addPublishedPlacement(session))).placement;
const archive = (id: string) =>
  database.write((session) =>
    session.update(placement).set({ status: "archived" }).where(eq(placement.id, id)),
  );

async function world() {
  const [me, other] = [await database.addUser(), await database.addUser("other@example.test")];
  const [first, second] = [await published(), await published()];
  const add = (userId: string, id: string) =>
    database.run((context) => saved.add(context, userId, id));
  const listOf = (userId: string, window = WINDOW) =>
    database.run((context) => saved.list(context, userId, window));
  return { me: me.id, other: other.id, first, second, add, listOf };
}

describe("bookmarks", () => {
  it("are kept once each, the latest first, a window at a time", async () => {
    const { me, first, second, add, listOf } = await world();
    for (const { id } of [first, second, first]) await add(me, id);
    const mark = ({ number, slug }: typeof first) => ({ number, slug });
    await expect(listOf(me)).resolves.toEqual([mark(second), mark(first)]);
    await expect(listOf(me, { limit: 1, offset: 1 })).resolves.toEqual([mark(first)]);
    await expect(database.run((context) => saved.count(context, me))).resolves.toBe(2);
  });

  it("are each person's own to read and to remove", async () => {
    const { me, other, first, second, add, listOf } = await world();
    await add(me, first.id);
    await add(other, second.id);
    const among = (userId: string) =>
      database.run((context) =>
        saved.savedAmong(context, userId, [first.slug!, second.slug!, "unknown"]),
      );
    await expect(among(me)).resolves.toEqual([first.slug]);
    await expect(database.run((context) => saved.savedAmong(context, me, []))).resolves.toEqual([]);
    await expect(
      database.run((context) => placements.findPublishedAmong(context, [])),
    ).resolves.toEqual([]);
    await expect(among(other)).resolves.toEqual([second.slug]);
    await expect(database.run((context) => saved.count(context, me))).resolves.toBe(1);
    await database.run((context) => saved.remove(context, other, first.slug!));
    await expect(listOf(me)).resolves.toHaveLength(1);
    await database.run((context) => saved.remove(context, me, first.slug!));
    await expect(listOf(me)).resolves.toEqual([]);
    await expect(listOf(other)).resolves.toHaveLength(1);
  });

  it("stay when the placement is taken down, which is then not found as published", async () => {
    const { me, first, second, add, listOf } = await world();
    await add(me, first.id);
    await archive(first.id);
    await expect(listOf(me)).resolves.toHaveLength(1);
    const live = await database.run((context) =>
      placements.findPublishedAmong(context, [first.slug!, second.slug!]),
    );
    expect(live.map((one) => one.placement.id)).toEqual([second.id]);
    expect(live[0].submission.id).toBe(second.publishedSubmissionId);
    await database.run((context) => saved.remove(context, me, first.slug!));
    await expect(listOf(me)).resolves.toEqual([]);
  });
});
