// Taking an image in: a link to send it to, and the checks once it is there.
import { describe, expect, it, vi } from "vitest";
import {
  discardFiles,
  finishUpload,
  MAX_MEDIA_BYTES,
  startUpload,
  UnreadableImageError,
  uploadKey,
  UPLOAD_LINK_SECONDS,
  variantKey,
} from "../../src";
import { bytes, mediaWork, picture } from "./memory";

const ORG = "11111111-1111-4111-8111-111111111111";
const ID = "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60";
const UPLOAD = uploadKey(ORG, ID);
const SIZES = (["original", "large", "medium", "thumb"] as const).map((size) =>
  variantKey(ID, size, "image/jpeg"),
);

describe("starting an upload", () => {
  it("gives a link to the private place for the organisation, signed for the type and size", async () => {
    const { work, tickets } = mediaWork();
    const started = await startUpload(work, {
      organisationId: ORG,
      contentType: "image/png",
      size: 900,
    });
    expect(started).toMatchObject({
      outcome: "started",
      id: ID,
      method: "PUT",
      url: expect.stringContaining(UPLOAD),
      headers: { "content-type": "image/png" },
    });
    expect(tickets).toEqual([
      { key: UPLOAD, contentType: "image/png", size: 900, seconds: UPLOAD_LINK_SECONDS },
    ]);
  });

  it.each([
    ["an empty file", "image/png", 0, "empty"],
    ["no size", "image/png", Number.NaN, "empty"],
    ["a file over the limit", "image/png", MAX_MEDIA_BYTES + 1, "too_large"],
    ["a type that is not taken", "image/gif", 900, "unsupported_type"],
    ["a vector image", "image/svg+xml", 900, "unsupported_type"],
  ])("refuses %s, and signs nothing", async (_, contentType, size, problem) => {
    const { work, tickets } = mediaWork();
    expect(await startUpload(work, { organisationId: ORG, contentType, size })).toEqual({
      outcome: "refused",
      problem,
    });
    expect(tickets).toEqual([]);
  });

  it("takes a file of exactly the largest size", async () => {
    const { work } = mediaWork();
    const started = await startUpload(work, {
      organisationId: ORG,
      contentType: "image/jpeg",
      size: MAX_MEDIA_BYTES,
    });
    expect(started.outcome).toBe("started");
  });

  it("gives each upload an ID of its own", async () => {
    let count = 0;
    const { work } = mediaWork(() => `id-${++count}`);
    const ask = () => startUpload(work, { organisationId: ORG, contentType: "image/png", size: 9 });
    const [one, two] = await Promise.all([ask(), ask()]);
    expect(one).toMatchObject({ id: "id-1" });
    expect(two).toMatchObject({ id: "id-2" });
  });
});

describe("finishing an upload", () => {
  it("keeps the image in each size, and the upload as given no longer", async () => {
    const { work, put, keys } = mediaWork();
    put(UPLOAD, picture("image/jpeg", 40, 20), "image/jpeg");
    const done = await finishUpload(work, { organisationId: ORG, id: ID });
    expect(done).toEqual({ outcome: "finished", contentType: "image/jpeg", width: 40, height: 20 });
    expect(keys()).toEqual([...SIZES].sort());
  });

  it("keeps each size as large as it is made, in the order of the sizes", async () => {
    const { work, put, held } = mediaWork();
    put(UPLOAD, picture("image/jpeg", 100, 50), "image/jpeg");
    await finishUpload(work, { organisationId: ORG, id: ID });
    const widths = SIZES.map((key) => held.get(key)?.body.at(-2));
    expect(widths).toEqual([100, 100, 80, 32]);
    expect(SIZES.map((key) => held.get(key)?.contentType)).toEqual(Array(4).fill("image/jpeg"));
  });

  it.each([
    ["nothing was uploaded", () => {}, ID],
    ["the ID is not one", () => {}, "../../elsewhere"],
    [
      "the upload is of another organisation",
      (put: ReturnType<typeof mediaWork>["put"]) =>
        put(uploadKey("other-org", ID), picture("image/jpeg"), "image/jpeg"),
      ID,
    ],
  ])("finds nothing when %s", async (_, arrange, id) => {
    const { work, put, held } = mediaWork();
    arrange(put);
    const before = [...held.keys()];
    expect(await finishUpload(work, { organisationId: ORG, id })).toEqual({ outcome: "missing" });
    expect([...held.keys()]).toEqual(before);
  });

  it("finds nothing the second time, since the first took the upload", async () => {
    const { work, put } = mediaWork();
    put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    await finishUpload(work, { organisationId: ORG, id: ID });
    expect(await finishUpload(work, { organisationId: ORG, id: ID })).toEqual({
      outcome: "missing",
    });
  });

  it.each([
    [
      "a file that is not an image",
      bytes(...[..."<script>alert(1)</script>"].map((c) => c.charCodeAt(0))),
      "image/jpeg",
      "unsupported_type",
    ],
    ["a PNG sent as a JPEG", picture("image/png"), "image/jpeg", "mismatched_type"],
    ["an empty file", bytes(), "image/jpeg", "empty"],
    [
      "a file sent as a type that is not taken",
      picture("image/jpeg"),
      "image/gif",
      "unsupported_type",
    ],
  ])("refuses %s, deleting it and keeping nothing", async (_, file, sentAs, problem) => {
    const { work, put, keys } = mediaWork();
    put(UPLOAD, file, sentAs);
    expect(await finishUpload(work, { organisationId: ORG, id: ID })).toEqual({
      outcome: "refused",
      problem,
    });
    expect(keys()).toEqual([]);
  });

  it("refuses a file over the limit without reading it", async () => {
    const { work, put, keys, storage } = mediaWork();
    const read = vi.spyOn(storage, "read");
    const big = new Uint8Array(MAX_MEDIA_BYTES + 1);
    big.set(picture("image/jpeg"));
    put(UPLOAD, big, "image/jpeg");
    expect(await finishUpload(work, { organisationId: ORG, id: ID })).toEqual({
      outcome: "refused",
      problem: "too_large",
    });
    expect(read).not.toHaveBeenCalled();
    expect(keys()).toEqual([]);
  });

  it("refuses an image the decoder cannot read, or reads as another type", async () => {
    const unreadable = mediaWork();
    unreadable.put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    const cannot = {
      ...unreadable.work,
      images: { ...unreadable.work.images, inspect: async () => undefined },
    };
    expect(await finishUpload(cannot, { organisationId: ORG, id: ID })).toEqual({
      outcome: "refused",
      problem: "unreadable",
    });
    expect(unreadable.keys()).toEqual([]);

    const other = mediaWork();
    other.put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    const reads = {
      ...other.work,
      images: {
        ...other.work.images,
        inspect: async () => ({ type: "image/png", width: 1, height: 1 }),
      },
    };
    expect(await finishUpload(reads, { organisationId: ORG, id: ID })).toEqual({
      outcome: "refused",
      problem: "mismatched_type",
    });
    expect(other.keys()).toEqual([]);
  });

  it("refuses an image that fails as it is remade, and keeps nothing", async () => {
    const { work, put, keys } = mediaWork();
    put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    const failing = {
      ...work,
      images: {
        ...work.images,
        render: async () => {
          throw new UnreadableImageError();
        },
      },
    };
    expect(await finishUpload(failing, { organisationId: ORG, id: ID })).toEqual({
      outcome: "refused",
      problem: "unreadable",
    });
    expect(keys()).toEqual([]);
  });

  it("does not hide any other failure, and keeps the upload to be tried again", async () => {
    const { work, put, keys } = mediaWork();
    put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    const broken = {
      ...work,
      images: {
        ...work.images,
        render: async () => {
          throw new Error("out of memory");
        },
      },
    };
    await expect(finishUpload(broken, { organisationId: ORG, id: ID })).rejects.toThrow(
      "out of memory",
    );
    expect(keys()).toEqual([UPLOAD]);
  });

  it("leaves what another finishing the same upload made, and the upload", async () => {
    const { work, put, held, keys } = mediaWork();
    put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    held.set(SIZES[0], { body: bytes(7), contentType: "image/jpeg" });
    expect(await finishUpload(work, { organisationId: ORG, id: ID })).toEqual({
      outcome: "missing",
    });
    expect(held.get(SIZES[0])?.body).toEqual(bytes(7));
    expect(keys()).toEqual([SIZES[0], UPLOAD].sort());
  });

  it("takes back the sizes it made when it fails part way, and keeps the upload", async () => {
    const { work, put, keys, storage } = mediaWork();
    put(UPLOAD, picture("image/jpeg"), "image/jpeg");
    const write = storage.write.bind(storage);
    let written = 0;
    storage.write = async (...given) => {
      if (++written === 3) throw new Error("the provider is down");
      return write(...given);
    };
    await expect(finishUpload(work, { organisationId: ORG, id: ID })).rejects.toThrow(
      "the provider is down",
    );
    expect(keys()).toEqual([UPLOAD]);
  });
});

describe("discarding the files of an image", () => {
  it("takes every size, and leaves the rest", async () => {
    const { work, held, keys } = mediaWork();
    for (const key of [...SIZES, "media/kept/original.jpg"])
      held.set(key, { body: bytes(1), contentType: "image/jpeg" });
    await discardFiles(work, ID, "image/jpeg");
    expect(keys()).toEqual(["media/kept/original.jpg"]);
  });

  it("does not mind sizes that are not there", async () => {
    const { work } = mediaWork();
    await expect(discardFiles(work, ID, "image/png")).resolves.toBeUndefined();
  });
});
