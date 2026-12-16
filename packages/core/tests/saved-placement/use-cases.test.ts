// A Volunteer's bookmarks (docs/03 §3, docs/04).
import { describe, expect, it } from "vitest";
import { PAGE_SIZE, type Actor } from "../../src";
import { ADMIN, FORM, HOST, VOLUNTEER } from "../placement/memory";
import { bookmarks } from "./memory";

type App = ReturnType<typeof bookmarks>;

const OTHER: Actor = { ...VOLUNTEER, userId: "another-volunteer" };

async function published(app: App, title: string) {
  const id = await app.publishedOne(title);
  return { id, slug: app.current(id).slug! };
}

const titles = async (app: App, actor: Actor = VOLUNTEER, page = 1) =>
  (await app.bookmarking.list(actor, page, FORM))!.items.map(
    (entry) => entry.placement?.answers.title ?? entry.number,
  );

describe("saving a placement", () => {
  it("keeps it on the list once, however often it is saved, the latest first", async () => {
    const app = bookmarks();
    const first = await published(app, "First");
    const second = await published(app, "Second");
    for (const slug of [first.slug, second.slug, first.slug]) {
      await expect(app.bookmarking.save(VOLUNTEER, slug)).resolves.toEqual({ outcome: "saved" });
    }
    expect(await titles(app)).toEqual(["Second", "First"]);
    await expect(app.bookmarking.count(VOLUNTEER)).resolves.toBe(2);
  });

  it("is a person's own: no one else sees it", async () => {
    const app = bookmarks();
    const { slug } = await published(app, "Mine");
    await app.bookmarking.save(VOLUNTEER, slug);
    expect(await titles(app, OTHER)).toEqual([]);
    await expect(app.bookmarking.count(OTHER)).resolves.toBe(0);
    await expect(app.bookmarking.savedAmong(OTHER, [slug])).resolves.toEqual([]);
    await app.bookmarking.remove(OTHER, slug);
    expect(await titles(app)).toEqual(["Mine"]);
  });

  it("is refused to anyone without the Volunteer role, verified", async () => {
    const app = bookmarks();
    const { slug } = await published(app, "Theirs");
    const unverified = { ...VOLUNTEER, emailVerified: false };
    for (const actor of [undefined, HOST, ADMIN, unverified]) {
      await expect(app.bookmarking.save(actor, slug)).resolves.toEqual({ outcome: "denied" });
      await expect(app.bookmarking.remove(actor, slug)).resolves.toEqual({ outcome: "denied" });
      await expect(app.bookmarking.list(actor, 1, FORM)).resolves.toBeUndefined();
      await expect(app.bookmarking.count(actor)).resolves.toBeUndefined();
      await expect(app.bookmarking.savedAmong(actor, [slug])).resolves.toBeUndefined();
    }
    expect(app.kept).toEqual([]);
  });

  it("finds nothing to save at an address that is not published", async () => {
    const app = bookmarks();
    const { id, slug } = await published(app, "Withdrawn");
    await app.review.archive(ADMIN, app.shown(id));
    for (const address of [slug, "no-such-placement"]) {
      await expect(app.bookmarking.save(VOLUNTEER, address)).resolves.toEqual({ outcome: "none" });
    }
    expect(app.kept).toEqual([]);
  });
});

describe("the saved list", () => {
  it("keeps one taken down, showing nothing of it, until it is removed", async () => {
    const app = bookmarks();
    const { id, slug } = await published(app, "Taken down later");
    await app.bookmarking.save(VOLUNTEER, slug);
    await app.review.archive(ADMIN, app.shown(id));
    const listed = await app.bookmarking.list(VOLUNTEER, 1, FORM);
    expect(listed!.items).toEqual([{ number: 1, slug, placement: undefined }]);
    await expect(app.bookmarking.remove(VOLUNTEER, slug)).resolves.toEqual({ outcome: "removed" });
    expect(await titles(app)).toEqual([]);
  });

  it("shows each as the public may: its organisation and no private answer", async () => {
    const app = bookmarks();
    const made = await app.develop.create(HOST);
    if (made.outcome !== "saved") throw new Error(made.outcome);
    const { id } = made.placement;
    await app.develop.save(HOST, app.shown(id), app.sent({ title: "Open", summary: "hidden" }));
    await app.develop.submit(HOST, app.shown(id));
    await app.review.approveAndPublish(ADMIN, app.shown(id), app.said);
    await app.bookmarking.save(VOLUNTEER, app.current(id).slug!);
    const [entry] = (await app.bookmarking.list(VOLUNTEER, 1, FORM))!.items;
    expect(entry.placement).toMatchObject({ host: "Made-up Trust", answers: { title: "Open" } });
    expect(JSON.stringify(entry)).not.toContain("hidden");
  });

  it("is read a page at a time", async () => {
    const app = bookmarks();
    for (let at = 0; at <= PAGE_SIZE; at += 1) {
      await app.bookmarking.save(VOLUNTEER, (await published(app, `Placement ${at}`)).slug);
    }
    await expect(app.bookmarking.list(VOLUNTEER, 1, FORM)).resolves.toMatchObject({
      hasMore: true,
    });
    expect(await titles(app, VOLUNTEER, 2)).toEqual(["Placement 0"]);
  });
});
