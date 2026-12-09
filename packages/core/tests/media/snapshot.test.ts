// The images a submission keeps, and the pictures made of them.
import { describe, expect, it } from "vitest";
import {
  sharedKeys,
  showPictures,
  snapshotOf,
  type ImageSnapshot,
  type Logo,
  type Photo,
} from "../../src";

const base = { organisationId: "o", uploadedBy: "u", createdAt: new Date(0) } as const;
const logo = (id: string, width = 2000): Logo => ({
  ...base,
  id,
  kind: "logo",
  contentType: "image/png",
  width,
  height: 1000,
  altText: `Logo ${id}`,
});
const photo = (id: string, slot: 1 | 2, width = 2000): Photo => ({
  ...base,
  id,
  kind: "photo",
  placementId: "p",
  slot,
  contentType: "image/jpeg",
  width,
  height: 500,
  altText: `Photo ${id}`,
});
const address = (key: string) => `https://x.test/${key}`;

describe("what a submission keeps of its images", () => {
  it("is the logo first, then the photos in their places, with only what is shown of each", () => {
    const kept = snapshotOf(logo("l"), [photo("b", 2), photo("a", 1)]);
    expect(kept.map(({ id }) => id)).toEqual(["l", "a", "b"]);
    expect(kept[0]).toEqual({
      id: "l",
      kind: "logo",
      contentType: "image/png",
      width: 2000,
      height: 1000,
      altText: "Logo l",
    });
    expect(kept[0]).not.toHaveProperty("slot");
    expect(kept[1]).toMatchObject({ slot: 1 });
    expect(JSON.stringify(kept)).not.toContain("uploadedBy");
  });

  it("is nothing for an organisation with no images", () => {
    expect(snapshotOf(undefined, [])).toEqual([]);
  });
});

describe("the files shared with visitors", () => {
  it("are every size but the original", () => {
    const [one] = snapshotOf(undefined, [photo("a", 1)]);
    expect(sharedKeys(one)).toEqual([
      "media/a/large.jpg",
      "media/a/medium.jpg",
      "media/a/thumb.jpg",
    ]);
  });
});

describe("the pictures shown", () => {
  it("come with every size by its width, the narrowest first, and the room the image takes", async () => {
    const shown = await showPictures(snapshotOf(logo("l"), [photo("a", 1)]), address);
    expect(shown.logo).toEqual({
      altText: "Logo l",
      width: 2000,
      height: 1000,
      sources: [
        { url: "https://x.test/media/l/thumb.png", width: 320 },
        { url: "https://x.test/media/l/medium.png", width: 800 },
        { url: "https://x.test/media/l/large.png", width: 1600 },
      ],
    });
    expect(shown.photos).toHaveLength(1);
    expect(shown.photos[0].altText).toBe("Photo a");
  });

  it("offer a small image once at its own width, not twice at one width", async () => {
    const [small] = snapshotOf(undefined, [photo("a", 1, 500)]);
    const { photos } = await showPictures([small], address);
    expect(photos[0].sources.map(({ width }) => width)).toEqual([320, 500]);
    // The widest size that is offered is the first of the equal ones.
    expect(photos[0].sources[1].url).toBe("https://x.test/media/a/large.jpg");
    const [tiny] = snapshotOf(undefined, [photo("b", 1, 100)]);
    expect((await showPictures([tiny], address)).photos[0].sources).toEqual([
      { url: "https://x.test/media/b/large.jpg", width: 100 },
    ]);
  });

  it("have no logo when there is none, and the photos in their order", async () => {
    const images: ReadonlyArray<ImageSnapshot> = snapshotOf(undefined, [
      photo("b", 2),
      photo("a", 1),
    ]);
    const shown = await showPictures(images, address);
    expect(shown).not.toHaveProperty("logo");
    expect(shown.photos.map(({ altText }) => altText)).toEqual(["Photo a", "Photo b"]);
  });

  it("are made from the addresses the caller gives, which may be waited for", async () => {
    const asked: string[] = [];
    await showPictures(snapshotOf(logo("l"), []), async (key) => {
      asked.push(key);
      return key;
    });
    expect(asked.sort()).toEqual(["media/l/large.png", "media/l/medium.png", "media/l/thumb.png"]);
  });
});
