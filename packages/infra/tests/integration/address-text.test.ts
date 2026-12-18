// An address names a placement by letters, digits and dashes. Anyone can write
// something else in one, which the database can't hold: it must find nothing,
// not fail (docs/03 §2).
import { describe, expect, it } from "vitest";
import { addVolunteer, publishedSlug } from "./applications-fixture";
import { form, services, useServices } from "./placements-fixture";

useServices();

const NOT_HELD = ["%", "\u0000", "a\u0000b", "records-1\u0000"];

describe("a placement's address that the database can't hold", () => {
  it.each(NOT_HELD)("finds no placement to show for %j", async (address) => {
    await publishedSlug();
    await expect(services.placements.published(address, form)).resolves.toBeUndefined();
  });

  it.each(NOT_HELD)("finds none to apply to, or to save, or to unsave for %j", async (address) => {
    await publishedSlug();
    const who = await addVolunteer(`volunteer@example.test`);
    await expect(services.applications.apply.start(who, address)).resolves.toMatchObject({
      outcome: "unavailable",
    });
    await expect(services.placements.bookmarks.save(who, address)).resolves.toEqual({
      outcome: "none",
    });
    await expect(services.placements.bookmarks.remove(who, address)).resolves.toEqual({
      outcome: "removed",
    });
    await expect(services.placements.bookmarks.savedAmong(who, [address])).resolves.toEqual([]);
  });

  it("still finds the placement at its own address", async () => {
    const slug = await publishedSlug();
    await expect(services.placements.published(slug, form)).resolves.toMatchObject({ slug });
  });
});
