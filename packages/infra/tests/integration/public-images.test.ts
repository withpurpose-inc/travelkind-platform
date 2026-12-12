// The public copies of images are removed by a job once nothing published uses
// them: after a revision replaces them, and after a take-down (docs/03 §2).
import { variantKey, type ImageTarget } from "@travelkind/core";
import { createDatabase, createPlacementRepository } from "@travelkind/db";
import { randomUUID } from "node:crypto";
import { setTimeout as pause } from "node:timers/promises";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { LOCAL_STORAGE } from "../../../../tools/local-storage";
import { TRIGGER_SECRET } from "../../../../tools/test-app";
import { prepareBuckets } from "../../src/adapters/storage/r2/buckets";
import { createServices, loadConfig } from "../../src";
import { addImage, inPublic, readyToSubmit } from "./placement-images-fixture";
import { makeImage } from "../../src/adapters/images/sharp/fixtures";
import {
  admin,
  app,
  current,
  host,
  rows,
  services,
  shown,
  useServices,
} from "./placements-fixture";

useServices();
beforeAll(() => prepareBuckets(LOCAL_STORAGE));

const NOTHING_SAID = { message: "", note: "" };

const approve = async (id: string) =>
  services.placements.review.approveAndPublish(admin, await shown(id), NOTHING_SAID);

async function published() {
  const made = await readyToSubmit();
  await services.placements.submit(host, await shown(made.id));
  await approve(made.id);
  return made;
}

const isPublic = async (image: string, type: "image/png" | "image/jpeg" = "image/jpeg") =>
  (await inPublic.stat(variantKey(image, "large", type))) !== undefined;

const gone = (image: string) =>
  vi.waitFor(async () => expect(await isPublic(image)).toBe(false), { timeout: 20_000 });

async function replacePhoto(id: string) {
  const target: ImageTarget = { kind: "photo", placementId: id, slot: 1 };
  await services.placements.startRevision(host, await shown(id));
  await services.placements.images.remove(host, target);
  const file = await makeImage("image/jpeg", 1200, 900);
  const photo = await addImage(target, file, "image/jpeg");
  await services.placements.submit(host, await shown(id));
  return photo;
}

describe("public copies of images", () => {
  it("are removed by the worker once a revision has replaced them", async () => {
    await services.startWorker();
    const { id, logo, photo } = await published();
    const next = await replacePhoto(id);
    await approve(id);
    await gone(photo);
    expect(await isPublic(next)).toBe(true);
    expect(await isPublic(logo, "image/png")).toBe(true);
  });

  it("are removed with no worker, after a revision and a take-down, where requests run the jobs", async () => {
    const { id, logo, photo } = await published();
    const triggered = createServices(
      loadConfig({ ...app.env, JOBS_MODE: "trigger", JOB_TRIGGER_SECRET: TRIGGER_SECRET }),
      { report: () => {} },
    );
    const { review } = triggered.placements;
    try {
      const next = await replacePhoto(id);
      await review.approveAndPublish(admin, await shown(id), NOTHING_SAID);
      await gone(photo);
      expect(await isPublic(next)).toBe(true);
      await review.archive(admin, await shown(id));
      await gone(next);
      expect(await isPublic(logo, "image/png")).toBe(false);
    } finally {
      await triggered.close();
    }
  });

  it("are asked to be removed only for what had been public", async () => {
    const { id } = await published();
    const asked = () => rows("SELECT data FROM pgboss.job WHERE name = 'media.unpublish'");
    expect(await asked()).toEqual([]);
    await services.placements.review.archive(admin, await shown(id));
    expect(await asked()).toEqual([{ data: { placementId: id } }]);
  });
});

describe("what is published of an organisation", () => {
  const repository = createPlacementRepository();
  const withDatabase = async <T>(
    work: (database: ReturnType<typeof createDatabase>) => Promise<T>,
  ) => {
    const database = createDatabase({ url: app.url, poolSize: 2 });
    try {
      return await work(database);
    } finally {
      await database.close();
    }
  };

  it("is its own live placements' images, until they are taken down", async () => {
    const { id, logo, photo } = await published();
    const { placement } = await current(id);
    const [{ id: theirs }] = await rows<{ id: string }>(
      `SELECT id FROM organisation WHERE id <> '${placement.organisationId}'`,
    );
    await withDatabase(async ({ transaction }) => {
      const live = (organisation: string) =>
        transaction.run(async (context) =>
          (await repository.liveImages(context, organisation)).map((image) => image.id),
        );
      await expect(live(placement.organisationId)).resolves.toEqual([logo, photo]);
      await expect(live(theirs)).resolves.toEqual([]);
      await services.placements.review.archive(admin, await shown(id));
      await expect(live(placement.organisationId)).resolves.toEqual([]);
    });
  });

  it("is changed by one at a time, and another organisation's alongside", async () => {
    const { placement } = await current((await published()).id);
    await withDatabase(async ({ transaction }) => {
      // Takes the lock and keeps it until let go.
      const take = (organisation: string) => {
        let letGo = () => {};
        let got = () => {};
        const held = new Promise<void>((resolve) => (letGo = resolve));
        const taken = new Promise<void>((resolve) => (got = resolve));
        const ended = transaction.run(async (context) => {
          await repository.lockPublicImages(context, organisation);
          got();
          await held;
        });
        return { taken, ended, letGo };
      };
      const first = take(placement.organisationId);
      await first.taken;
      // With the pool's two connections: one holds, one asks.
      const second = take(placement.organisationId);
      let secondHasIt = false;
      void second.taken.then(() => (secondHasIt = true));
      await pause(500);
      expect(secondHasIt).toBe(false);
      first.letGo();
      await second.taken;

      // Held by the second still, and no bar to another organisation.
      const other = take(randomUUID());
      await other.taken;
      other.letGo();
      second.letGo();
      await Promise.all([first.ended, second.ended, other.ended]);
    });
  });
});
