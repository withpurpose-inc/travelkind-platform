// What a placement is published with: its images, kept in the submission and made
// public on approval, through the services with the real database, the
// S3-compatible server compose.yaml starts, and sharp (docs/03 §2).
import { variantKey, type ImageTarget } from "@travelkind/core";
import { beforeAll, describe, expect, it } from "vitest";
import { LOCAL_STORAGE } from "../../../../tools/local-storage";
import { makeImage } from "../../src/adapters/images/sharp/fixtures";
import { createR2ObjectStorage } from "../../src/adapters/storage/r2";
import { prepareBuckets } from "../../src/adapters/storage/r2/buckets";
import {
  admin,
  form,
  create,
  current,
  host,
  rows,
  sent,
  services,
  shown,
  useServices,
} from "./placements-fixture";

useServices();
beforeAll(() => prepareBuckets(LOCAL_STORAGE));

const SAID = { altText: "A team at work", permission: true } as const;

async function addImage(target: ImageTarget, file: Uint8Array, type: "image/png" | "image/jpeg") {
  const { images } = services.placements;
  const started = await images.start(host, target, {
    contentType: type,
    size: file.length,
    ...SAID,
  });
  if (started.outcome !== "started") throw new Error(JSON.stringify(started));
  const put = await fetch(started.url, { method: "PUT", headers: started.headers, body: file });
  if (!put.ok) throw new Error(`not stored: ${put.status}`);
  const done = await images.finish(host, target, { id: started.id, ...SAID });
  if (done.outcome !== "added") throw new Error(JSON.stringify(done));
  return started.id;
}

async function readyToSubmit() {
  const { id } = await create();
  await services.placements.save(host, await shown(id), sent());
  const logo = await addImage(
    { kind: "logo" },
    await makeImage("image/png", 900, 300),
    "image/png",
  );
  const photo = await addImage(
    { kind: "photo", placementId: id, slot: 1 },
    await makeImage("image/jpeg", 1800, 1200),
    "image/jpeg",
  );
  return { id, logo, photo };
}

const publicUrl = (key: string) => `${LOCAL_STORAGE.publicBaseUrl}/${key}`;
// The public place, read as a private one: the server serves nothing unsigned.
const inPublic = createR2ObjectStorage({
  ...LOCAL_STORAGE,
  privateBucket: LOCAL_STORAGE.publicBucket,
});

describe("a placement with images through the services", () => {
  it("keeps the images in the submission, in the database, as they were sent", async () => {
    const { id, logo, photo } = await readyToSubmit();
    expect(await services.placements.submit(host, await shown(id))).toMatchObject({
      outcome: "submitted",
    });
    const [{ media_snapshot: kept }] = await rows<{ media_snapshot: unknown }>(
      "SELECT media_snapshot FROM placement_submission",
    );
    expect(kept).toEqual([
      expect.objectContaining({ id: logo, kind: "logo", width: 900, height: 300 }),
      expect.objectContaining({ id: photo, kind: "photo", slot: 1, width: 1800, height: 1200 }),
    ]);
  });

  it("is shown to an Admin by links to the files kept private, which are not public yet", async () => {
    const { id, photo } = await readyToSubmit();
    await services.placements.submit(host, await shown(id));
    const { pictures } = await current(id);
    const [large] = pictures.photos[0].sources.slice(-1);
    expect(large.url).toContain(`media/${photo}/`);
    expect((await fetch(large.url)).status).toBe(200);
    expect(await inPublic.stat(variantKey(photo, "large", "image/jpeg"))).toBeUndefined();
  });

  it("is made public when approved, each size but the original, and read as published", async () => {
    const { id, logo, photo } = await readyToSubmit();
    await services.placements.submit(host, await shown(id));
    await services.placements.review.approveAndPublish(admin, await shown(id), {
      message: "",
      note: "",
    });
    const { placement } = await current(id);
    for (const [name, type] of [
      [logo, "image/png"],
      [photo, "image/jpeg"],
    ] as const) {
      for (const size of ["large", "medium", "thumb"] as const) {
        expect(await inPublic.stat(variantKey(name, size, type))).toBeDefined();
      }
      expect(await inPublic.stat(variantKey(name, "original", type))).toBeUndefined();
    }
    const found = await services.placements.published(placement.slug!, form);
    expect(found?.pictures.logo?.sources.map(({ width }) => width)).toEqual([320, 800, 900]);
    expect(found?.pictures.photos[0].sources.map(({ url }) => url)).toEqual(
      ["thumb", "medium", "large"].map((size) =>
        publicUrl(variantKey(photo, size as "thumb", "image/jpeg")),
      ),
    );
  });

  it("shares a logo between placements without trouble when the second is approved", async () => {
    const first = await readyToSubmit();
    await services.placements.submit(host, await shown(first.id));
    await services.placements.review.approveAndPublish(admin, await shown(first.id), {
      message: "",
      note: "",
    });
    const { id } = await create();
    await services.placements.save(host, await shown(id), sent({ title: "Second" }));
    await services.placements.submit(host, await shown(id));
    expect(
      await services.placements.review.approveAndPublish(admin, await shown(id), {
        message: "",
        note: "",
      }),
    ).toMatchObject({ outcome: "reviewed", placement: { status: "published" } });
  });

  it("is not published when a file has gone, and the decision is not kept", async () => {
    const { id, photo } = await readyToSubmit();
    await services.placements.submit(host, await shown(id));
    await createR2ObjectStorage(LOCAL_STORAGE).delete(variantKey(photo, "medium", "image/jpeg"));
    await expect(
      services.placements.review.approveAndPublish(admin, await shown(id), {
        message: "",
        note: "",
      }),
    ).resolves.toEqual({ outcome: "images_missing" });
    // The transaction was undone: it is still waiting for a decision.
    expect(
      await rows(
        "SELECT decision, status FROM placement_submission JOIN placement ON placement.id = placement_id",
      ),
    ).toEqual([{ decision: null, status: "submitted" }]);
  });
});
