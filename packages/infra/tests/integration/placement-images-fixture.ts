// Placements with images through the services: what the tests of publishing them
// share, over the S3-compatible server compose.yaml starts.
import type { ImageTarget } from "@travelkind/core";
import { LOCAL_STORAGE } from "../../../../tools/local-storage";
import { makeImage } from "../../src/adapters/images/sharp/fixtures";
import { createR2ObjectStorage } from "../../src/adapters/storage/r2";
import { create, host, sent, services, shown } from "./placements-fixture";

const SAID = { altText: "A team at work", permission: true } as const;

export async function addImage(
  target: ImageTarget,
  file: Uint8Array,
  type: "image/png" | "image/jpeg",
) {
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

export async function readyToSubmit() {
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

// The public place, read as a private one: the server serves nothing unsigned.
export const inPublic = createR2ObjectStorage({
  ...LOCAL_STORAGE,
  privateBucket: LOCAL_STORAGE.publicBucket,
});
