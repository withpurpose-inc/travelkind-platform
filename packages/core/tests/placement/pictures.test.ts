// The images a submission is sent with, shown to those who may see them, and made
// public with the placement.
import { describe, expect, it } from "vitest";
import { readPlacements, reviewPlacements, SHOWN_LINK_SECONDS } from "../../src";
import { LOGO, SAID, setUp } from "./images-memory";
import { ADMIN, FORM, HOST, OTHER_HOST } from "./memory";

async function withImages() {
  const world = await setUp();
  const { images, photo, sent, placementId } = world;
  const logo = await sent(HOST, LOGO);
  await images.finish(HOST, LOGO, { id: logo, ...SAID, altText: "The logo" });
  const one = await sent(HOST, photo(1));
  await images.finish(HOST, photo(1), { id: one, ...SAID, altText: "First" });
  return { ...world, logo, one, id: placementId };
}

describe("submitting with images", () => {
  it("keeps what each image said and where its files are, as they were sent", async () => {
    const { develop, shown, id, submitted, logo, one, images, photo } = await withImages();
    await develop.submit(HOST, shown(id));
    expect(submitted[0].images).toEqual([
      expect.objectContaining({ id: logo, kind: "logo", altText: "The logo" }),
      expect.objectContaining({ id: one, kind: "photo", slot: 1, altText: "First" }),
    ]);
    // Said again, it is the Host's own record that changes, not what was sent.
    await images.describe(HOST, photo(1), "Changed").catch(() => undefined);
    expect(submitted[0].images[1].altText).toBe("First");
  });

  it("keeps none for a placement with no images", async () => {
    const { develop, shown, drafted, submitted } = await setUp();
    const id = await drafted("Plain");
    await develop.submit(HOST, shown(id));
    expect(submitted[0].images).toEqual([]);
  });
});

describe("what a Host and an Admin are shown", () => {
  it("shows a Host the images as they are now, by links that expire", async () => {
    const { read, id, logo, one } = await withImages();
    const record = await read.own(HOST, id);
    expect(record?.pictures.logo?.altText).toBe("The logo");
    expect(record?.pictures.photos).toHaveLength(1);
    // The stub's picture is small, so it has the one size, at its own width.
    expect(record?.pictures.photos[0].sources).toEqual([
      {
        url: `https://storage.example.test/shown/media/${one}/large.jpg?for=${SHOWN_LINK_SECONDS}`,
        width: 40,
      },
    ]);
    expect(record?.pictures.logo?.sources[0].url).toContain(`media/${logo}/`);
  });

  it("shows nobody another organisation's images", async () => {
    const { read, id } = await withImages();
    expect(await read.own(OTHER_HOST, id)).toBeUndefined();
  });

  it("shows an Admin the latest submission's images, whatever the Host has changed since", async () => {
    const { read, id, develop, shown, review, one, images, photo, said } = await withImages();
    await develop.submit(HOST, shown(id));
    await review.requestChanges(ADMIN, shown(id), said);
    await images.remove(HOST, photo(1));
    const seen = await read.forReview(ADMIN, id);
    expect(seen?.pictures.photos[0].sources.map(({ url }) => url).join()).toContain(
      `media/${one}/`,
    );
    // The Host's own view is of what is there now.
    expect((await read.own(HOST, id))?.pictures.photos).toEqual([]);
  });

  it("shows an Admin the images of the latest of several submissions", async () => {
    const { read, id, develop, shown, review, said, one, images, photo, sent } = await withImages();
    await develop.submit(HOST, shown(id));
    await review.requestChanges(ADMIN, shown(id), said);
    await images.remove(HOST, photo(1));
    const second = await sent(HOST, photo(1));
    await images.finish(HOST, photo(1), { id: second, ...SAID, altText: "Second" });
    await develop.submit(HOST, shown(id));
    const urls = (await read.forReview(ADMIN, id))?.pictures.photos[0].sources.map(
      ({ url }) => url,
    );
    expect(urls?.join()).toContain(`media/${second}/`);
    expect(urls?.join()).not.toContain(`media/${one}/`);
  });

  it("shows an Admin none for a placement never submitted", async () => {
    const { read, id } = await withImages();
    expect((await read.forReview(ADMIN, id))?.pictures).toEqual({ photos: [] });
  });
});

describe("approving with images", () => {
  it("makes the files of each size public, and the original not", async () => {
    const { develop, shown, id, review, said, files, one, logo } = await withImages();
    await develop.submit(HOST, shown(id));
    await review.approveAndPublish(ADMIN, shown(id), said);
    expect([...files.shared].sort()).toEqual(
      [logo, one]
        .flatMap((name, at) =>
          ["large", "medium", "thumb"].map((size) => `media/${name}/${size}.${at ? "jpg" : "jpg"}`),
        )
        .sort(),
    );
    expect([...files.shared].some((key) => key.includes("original"))).toBe(false);
  });

  it("does not make them public when it only asks for changes", async () => {
    const { develop, shown, id, review, said, files } = await withImages();
    await develop.submit(HOST, shown(id));
    await review.requestChanges(ADMIN, shown(id), said);
    expect(files.shared.size).toBe(0);
  });

  it("leaves a file that is public already, as an organisation's logo is on each of its placements", async () => {
    const { develop, shown, id, review, said, files, drafted, current } = await withImages();
    await develop.submit(HOST, shown(id));
    await review.approveAndPublish(ADMIN, shown(id), said);
    const before = files.shared.size;
    const second = await drafted("Second");
    await develop.submit(HOST, shown(second));
    const result = await review.approveAndPublish(ADMIN, shown(second), said);
    expect(result).toMatchObject({ outcome: "reviewed", placement: { status: "published" } });
    // Only the logo is on both: the second has no photo.
    expect(files.shared.size).toBe(before);
    expect(current(second).status).toBe("published");
  });

  it("is not done, and nothing is published or told, when a file is missing", async () => {
    const { develop, shown, id, review, said, files, one, current, onPublished } =
      await withImages();
    await develop.submit(HOST, shown(id));
    files.held.delete(`media/${one}/medium.jpg`);
    await expect(review.approveAndPublish(ADMIN, shown(id), said)).resolves.toEqual({
      outcome: "images_missing",
    });
    expect(onPublished).not.toHaveBeenCalled();
    expect(current(id).status).toBe("submitted");
    expect(current(id).publishedSubmissionId).toBeUndefined();
  });

  it("is not done without storage when there are images to publish", async () => {
    const { develop, shown, id, transaction, repository, audit, said, current } =
      await withImages();
    await develop.submit(HOST, shown(id));
    const without = reviewPlacements({ transaction, placements: repository, audit });
    await expect(without.approveAndPublish(ADMIN, shown(id), said)).rejects.toThrow(/storage/);
    expect(current(id).status).toBe("submitted");
  });

  it("needs no storage when there are no images", async () => {
    const { develop, shown, drafted, transaction, repository, audit, said, current } =
      await setUp();
    const id = await drafted("Plain");
    await develop.submit(HOST, shown(id));
    const without = reviewPlacements({ transaction, placements: repository, audit });
    await expect(without.approveAndPublish(ADMIN, shown(id), said)).resolves.toMatchObject({
      outcome: "reviewed",
    });
    expect(current(id).status).toBe("published");
  });
});

describe("what anyone is shown of a published placement", () => {
  it("is the images it was approved with, by the addresses of their public files", async () => {
    const { develop, shown, id, review, said, read, current, one, images, photo } =
      await withImages();
    await develop.submit(HOST, shown(id));
    await review.approveAndPublish(ADMIN, shown(id), said);
    // Changed since: what is shown is what was approved.
    await images.remove(HOST, photo(1)).catch(() => undefined);
    const found = await read.published(current(id).slug!, FORM);
    expect(found?.pictures.logo?.altText).toBe("The logo");
    const urls = found?.pictures.photos[0].sources.map(({ url }) => url) ?? [];
    expect(urls).toEqual([`https://public.example.test/media/${one}/large.jpg`]);
    expect(urls.join()).not.toContain("shown");
  });

  it("is none where no storage is set up, however many images it has", async () => {
    const {
      develop,
      shown,
      id,
      review,
      said,
      current,
      transaction,
      repository,
      organisations,
      media,
    } = await withImages();
    await develop.submit(HOST, shown(id));
    await review.approveAndPublish(ADMIN, shown(id), said);
    const read = readPlacements({
      transaction,
      placements: repository,
      organisations,
      media: media.repository,
    });
    expect((await read.published(current(id).slug!, FORM))?.pictures).toEqual({ photos: [] });
    expect((await read.own(HOST, id))?.pictures).toEqual({ photos: [] });
  });

  it("is none where there are no images", async () => {
    const { develop, shown, drafted, review, said, read, current } = await setUp();
    const id = await drafted("Plain");
    await develop.submit(HOST, shown(id));
    await review.approveAndPublish(ADMIN, shown(id), said);
    expect((await read.published(current(id).slug!, FORM))?.pictures).toEqual({ photos: [] });
  });
});
