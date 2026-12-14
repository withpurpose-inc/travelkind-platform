// Sweeping the files that no image uses.
import { describe, expect, it, vi } from "vitest";
import {
  MEDIA_TYPES,
  MEDIA_VARIANTS,
  readMediaKey,
  SWEEP_BATCH,
  sweepUnusedMedia,
  uploadKey,
  variantKey,
  type MediaType,
  type Transaction,
} from "../../src";
import { bytes, mediaWork, memoryMedia } from "./memory";

const ORG = "11111111-1111-4111-8111-111111111111";
const KEPT = "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60";
const SENT = "1c1f7a1d-6e4b-4b75-8b4a-4a2d3e5f6a71";
const GONE = "2d2a8b2e-7f5c-4c86-9c5b-5b3e4f6a7b82";
const SIZES = ["original", "large", "medium", "thumb"] as const;
const filesOf = (id: string) => SIZES.map((size) => variantKey(id, size, "image/jpeg"));

const BEFORE = new Date("2026-01-10T00:00:00Z");
const OLD = new Date("2026-01-01T00:00:00Z");
const NEW = new Date("2026-01-10T12:00:00Z");

function setup() {
  const files = mediaWork();
  const records = memoryMedia();
  const transaction: Transaction = { run: (work) => work({} as never) };
  const sweep = (stop?: { aborted: boolean }) =>
    sweepUnusedMedia(
      { storage: files.storage, media: records.repository, transaction },
      BEFORE,
      stop,
    );
  const keep = (key: string, modifiedAt = OLD) =>
    files.put(key, bytes(1), "image/jpeg", modifiedAt);
  return { ...files, records, sweep, keep, transaction };
}

describe("what a key in the media folder is", () => {
  it.each([
    [variantKey(KEPT, "thumb", "image/webp"), { kind: "file", id: KEPT }],
    [variantKey(KEPT, "original", "image/png"), { kind: "file", id: KEPT }],
    [uploadKey(ORG, SENT), { kind: "upload" }],
  ])("reads %s", (key, read) => expect(readMediaKey(key)).toEqual(read));

  it("reads every file the app makes of an image, of every size and type, as that image's", () => {
    for (const variant of MEDIA_VARIANTS) {
      for (const type of Object.keys(MEDIA_TYPES) as MediaType[]) {
        expect(readMediaKey(variantKey(KEPT, variant, type))).toEqual({ kind: "file", id: KEPT });
      }
    }
  });

  it.each([
    "contract/a.bin",
    "media/not-an-id/original.jpg",
    `media/${KEPT}/original.gif`,
    `media/${KEPT}/huge.jpg`,
    `media/${KEPT}/original.jpg/extra`,
    `media/${ORG}/not-an-id/upload`,
    `media/${ORG}/${SENT}/other`,
    `media/${ORG}/${SENT}/upload/extra`,
    `other/${ORG}/${SENT}/upload`,
    `other/${KEPT}/original.jpg`,
    `media/${KEPT}`,
    "media/",
  ])("leaves %s alone", (key) => expect(readMediaKey(key)).toBeUndefined());
});

describe("sweeping unused image files", () => {
  it("takes the files of an image no record or submission has, and an upload never finished", async () => {
    const { keep, sweep, keys } = setup();
    for (const key of [...filesOf(GONE), uploadKey(ORG, SENT)]) keep(key);
    expect(await sweep()).toEqual({ uploads: 1, files: 4 });
    expect(keys()).toEqual([]);
  });

  it("keeps the files of an image a record has, and one a submission was sent with", async () => {
    const { keep, sweep, keys, records } = setup();
    records.records.set(KEPT, { id: KEPT } as never);
    records.submitted.add(SENT);
    for (const key of [...filesOf(KEPT), ...filesOf(SENT), ...filesOf(GONE)]) keep(key);
    expect(await sweep()).toEqual({ uploads: 0, files: 4 });
    expect(keys()).toEqual([...filesOf(KEPT), ...filesOf(SENT)].sort());
  });

  it("keeps what is newer than the time given, whoever uses it", async () => {
    const { keep, sweep, keys } = setup();
    for (const key of [...filesOf(GONE), uploadKey(ORG, SENT)]) keep(key, NEW);
    keep(filesOf(GONE)[0], BEFORE);
    expect(await sweep()).toEqual({ uploads: 0, files: 0 });
    expect(keys()).toHaveLength(5);
  });

  it("touches nothing outside the images' own keys", async () => {
    const { keep, sweep, keys } = setup();
    for (const key of ["media/readme.txt", `media/${GONE}/odd.jpg`, "other/a.bin"]) keep(key);
    expect(await sweep()).toEqual({ uploads: 0, files: 0 });
    expect(keys()).toHaveLength(3);
  });

  it("asks the records nothing about an upload that was never finished", async () => {
    const { keep, sweep, transaction, records } = setup();
    const asked = vi.spyOn(records.repository, "inUse");
    const run = vi.spyOn(transaction, "run");
    keep(uploadKey(ORG, SENT));
    expect(await sweep()).toEqual({ uploads: 1, files: 0 });
    expect(asked).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("looks up each image once however many files it has, in batches", async () => {
    const { keep, sweep, records } = setup();
    const asked = vi.spyOn(records.repository, "inUse");
    const total = SWEEP_BATCH + 1;
    const ids = Array.from({ length: total }, (_, at) => {
      const id = `00000000-0000-4000-8000-${String(at).padStart(12, "0")}`;
      keep(variantKey(id, "thumb", "image/jpeg"));
      return id;
    });
    expect(await sweep()).toEqual({ uploads: 0, files: total });
    expect(asked.mock.calls.map(([, given]) => given.length)).toEqual([SWEEP_BATCH, 1]);
    expect(asked.mock.calls.flatMap(([, given]) => given).sort()).toEqual(ids.sort());
  });

  it("ends between two files when told to stop", async () => {
    const { keep, sweep, keys, storage } = setup();
    for (const key of filesOf(GONE)) keep(key);
    const stopping = { aborted: false };
    const remove = storage.delete.bind(storage);
    vi.spyOn(storage, "delete").mockImplementation((key) => {
      stopping.aborted = true;
      return remove(key);
    });
    expect(await sweep(stopping)).toEqual({ uploads: 0, files: 1 });
    expect(keys()).toHaveLength(3);
  });

  it("reads no further into the folder once told to stop, even where all is in use", async () => {
    const { sweep, storage } = setup();
    const stopping = { aborted: false };
    let read = 0;
    vi.spyOn(storage, "list").mockImplementation(async function* () {
      for (const key of filesOf(GONE)) {
        read += 1;
        stopping.aborted = true;
        yield { key, modifiedAt: NEW };
      }
    });
    await sweep(stopping);
    expect(read).toBe(1);
  });

  it("sweeps everything while nothing tells it to stop", async () => {
    const { keep, sweep, keys } = setup();
    for (const key of filesOf(GONE)) keep(key);
    expect(await sweep({ aborted: false })).toEqual({ uploads: 0, files: 4 });
    expect(keys()).toEqual([]);
  });

  it("does nothing, and asks nothing, for an empty folder", async () => {
    const { sweep, records } = setup();
    const asked = vi.spyOn(records.repository, "inUse");
    expect(await sweep()).toEqual({ uploads: 0, files: 0 });
    expect(asked).not.toHaveBeenCalled();
  });
});
