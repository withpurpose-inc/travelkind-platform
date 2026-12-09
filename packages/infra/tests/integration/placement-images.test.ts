// Images of placements through the services, with the real database, the
// S3-compatible server compose.yaml starts, and sharp (docs/03 §2).
import { MEDIA_VARIANTS, variantKey, uploadKey, type ImageTarget } from "@travelkind/core";
import { beforeAll, describe, expect, it } from "vitest";
import { LOCAL_STORAGE } from "../../../../tools/local-storage";
import { makeImage, recordedIn } from "../../src/adapters/images/sharp/fixtures";
import { createR2ObjectStorage } from "../../src/adapters/storage/r2";
import { prepareBuckets } from "../../src/adapters/storage/r2/buckets";
import { createServices, loadConfig } from "../../src";
import { app, create, host, otherHost, rows, services, useServices } from "./placements-fixture";

useServices();
beforeAll(() => prepareBuckets(LOCAL_STORAGE));

const storage = createR2ObjectStorage(LOCAL_STORAGE);
const SAID = { altText: "A team at work", permission: true } as const;

// What the browser does: asks for a link, sends the file to it, and says it is done.
async function upload(target: ImageTarget, file: Uint8Array, type = "image/jpeg", actor = host) {
  const started = await services.placements.images.start(actor, target, {
    contentType: type,
    size: file.length,
    ...SAID,
  });
  if (started.outcome !== "started") throw new Error(JSON.stringify(started));
  const sentTo = await fetch(started.url, {
    method: started.method,
    headers: started.headers,
    body: file,
  });
  return { started, sentTo };
}
const finish = (target: ImageTarget, id: string, actor = host) =>
  services.placements.images.finish(actor, target, { id, ...SAID });

const photo = async (): Promise<ImageTarget> => ({
  kind: "photo",
  placementId: (await create()).id,
  slot: 1,
});

describe("a photo through the services", () => {
  it("is kept in each size, with what the camera recorded left out", async () => {
    const target = await photo();
    const file = await makeImage("image/jpeg", 1200, 800, { located: true, orientation: 6 });
    const { started, sentTo } = await upload(target, file);
    expect(sentTo.ok).toBe(true);
    const done = await finish(target, started.id);
    expect(done).toMatchObject({
      outcome: "added",
      // Turned upright: 800 wide and 1200 tall.
      image: { kind: "photo", slot: 1, width: 800, height: 1200, contentType: "image/jpeg" },
    });
    for (const variant of MEDIA_VARIANTS) {
      expect(await storage.stat(variantKey(started.id, variant, "image/jpeg"))).toMatchObject({
        contentType: "image/jpeg",
      });
    }
    const thumb = await storage.read(variantKey(started.id, "thumb", "image/jpeg"));
    expect(await recordedIn(thumb!)).toMatchObject({ exif: false });
    // The upload as given, with its location in it, is not kept.
    expect(await storage.stat(uploadKey((await organisationOf())!, started.id))).toBeUndefined();
    expect(await rows("SELECT kind, slot, alt_text FROM placement_media")).toEqual([
      { kind: "photo", slot: 1, alt_text: "A team at work" },
    ]);
  });

  it("is refused by the storage when the file sent is not the size that was signed", async () => {
    const target = await photo();
    const file = await makeImage("image/png", 60, 40);
    const started = await services.placements.images.start(host, target, {
      contentType: "image/png",
      size: file.length,
      ...SAID,
    });
    if (started.outcome !== "started") throw new Error("no link");
    const bigger = new Uint8Array(file.length + 10);
    bigger.set(file);
    const sentTo = await fetch(started.url, {
      method: "PUT",
      headers: started.headers,
      body: bigger,
    });
    expect(sentTo.ok).toBe(false);
    expect(await finish(target, started.id)).toEqual({ outcome: "missing" });
  });

  it("is refused when the file is not an image, and nothing of it is kept", async () => {
    const target = await photo();
    const text = new TextEncoder().encode("<script>alert(1)</script>");
    const { started } = await upload(target, text, "image/jpeg");
    expect(await finish(target, started.id)).toEqual({
      outcome: "refused",
      problem: "unsupported_type",
    });
    expect(await storage.stat(uploadKey((await organisationOf())!, started.id))).toBeUndefined();
    expect(await rows("SELECT id FROM placement_media")).toEqual([]);
  });

  it("is replaced by a new photo in its place, and the old files of a draft are deleted", async () => {
    const target = await photo();
    const first = await upload(target, await makeImage("image/png", 100, 80), "image/png");
    await finish(target, first.started.id);
    const second = await upload(target, await makeImage("image/webp", 120, 90), "image/webp");
    expect(await finish(target, second.started.id)).toMatchObject({ outcome: "added" });
    expect(await rows("SELECT id FROM placement_media")).toEqual([{ id: second.started.id }]);
    expect(
      await storage.stat(variantKey(first.started.id, "original", "image/png")),
    ).toBeUndefined();
    expect(
      await storage.stat(variantKey(second.started.id, "original", "image/webp")),
    ).toBeDefined();
  });

  it("is not touched by a Host of another organisation", async () => {
    const target = await photo();
    const { started } = await upload(target, await makeImage("image/png", 50, 50), "image/png");
    expect(await finish(target, started.id, otherHost)).toEqual({ outcome: "none" });
    expect(await rows("SELECT id FROM placement_media")).toEqual([]);
  });
});

describe("a logo through the services", () => {
  it("belongs to the organisation, and a second replaces it", async () => {
    const one = await upload({ kind: "logo" }, await makeImage("image/png", 90, 90), "image/png");
    await finish({ kind: "logo" }, one.started.id);
    const two = await upload({ kind: "logo" }, await makeImage("image/png", 80, 80), "image/png");
    await finish({ kind: "logo" }, two.started.id);
    expect(await rows("SELECT id, kind, placement_id FROM placement_media")).toEqual([
      { id: two.started.id, kind: "logo", placement_id: null },
    ]);
  });
});

describe("where no storage is set up", () => {
  it("takes no image in, and says so", async () => {
    const none = createServices(loadConfig({ ...app.env, STORAGE_PROVIDER: "" }), {
      report: () => {},
    });
    try {
      const target = await photo();
      expect(
        await none.placements.images.start(host, target, {
          contentType: "image/png",
          size: 9,
          ...SAID,
        }),
      ).toEqual({
        outcome: "unavailable",
      });
    } finally {
      await none.close();
    }
  });
});

// The organisation of the Host, which the key of an upload names.
async function organisationOf() {
  const [{ id }] = await rows<{ id: string }>(
    `SELECT organisation_id AS id FROM organisation_member WHERE user_id = '${host.userId}'`,
  );
  return id;
}
