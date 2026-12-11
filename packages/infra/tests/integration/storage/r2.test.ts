// The R2 adapter against the S3-compatible server compose.yaml starts.
import { beforeAll, describe, expect, it } from "vitest";
import { LOCAL_STORAGE } from "../../../../../tools/local-storage";
import { prepareBuckets, readFromPublicBucket } from "../../../src/adapters/storage/r2/buckets";
import { createR2ObjectStorage } from "../../../src/adapters/storage/r2";
import { describeContract } from "../../contracts/contract";
import { STORAGE_CASES } from "../../contracts/object-storage";

// How many files S3's listing gives at most in one answer.
const PAGE_OF_PROVIDER = 1000;
const WRITES_AT_ONCE = 50;

beforeAll(() => prepareBuckets(LOCAL_STORAGE));

describeContract("the R2 object storage", STORAGE_CASES, async () => ({
  subject: {
    storage: createR2ObjectStorage(LOCAL_STORAGE),
    async upload(ticket, body, contentType) {
      const response = await fetch(ticket.url, {
        method: ticket.method,
        headers: { ...ticket.headers, "content-type": contentType },
        body,
      });
      return response.ok;
    },
    async fetchSigned(url) {
      const response = await fetch(url);
      return response.ok ? new Uint8Array(await response.arrayBuffer()) : undefined;
    },
    inPublic: (key) => readFromPublicBucket(LOCAL_STORAGE, key),
  },
}));

describe("the R2 object storage", () => {
  it("does not take a server that cannot be reached for a file that is not there", async () => {
    const storage = createR2ObjectStorage({ ...LOCAL_STORAGE, endpoint: "http://127.0.0.1:1" });
    await expect(storage.read("a/b.png")).rejects.toThrow();
    await expect(storage.stat("a/b.png")).rejects.toThrow();
  });

  it("lists every file of a folder, though it takes more than one page of the provider's", async () => {
    const storage = createR2ObjectStorage(LOCAL_STORAGE);
    const folder = `paged/${crypto.randomUUID()}/`;
    const keys = Array.from({ length: PAGE_OF_PROVIDER + 5 }, (_, at) => `${folder}${at}.bin`);
    const body = Uint8Array.from([1]);
    for (let from = 0; from < keys.length; from += WRITES_AT_ONCE) {
      await Promise.all(
        keys.slice(from, from + WRITES_AT_ONCE).map((key) => storage.write(key, body, "image/png")),
      );
    }
    const found: string[] = [];
    for await (const { key } of storage.list(folder)) found.push(key);
    expect(found.sort()).toEqual([...keys].sort());
    for (let from = 0; from < keys.length; from += WRITES_AT_ONCE) {
      await Promise.all(keys.slice(from, from + WRITES_AT_ONCE).map((key) => storage.delete(key)));
    }
  });

  it("makes the buckets once, and leaves what they hold", async () => {
    const storage = createR2ObjectStorage(LOCAL_STORAGE);
    await storage.write("prepared/once.bin", Uint8Array.from([1]), "image/png");
    await prepareBuckets(LOCAL_STORAGE);
    expect(await storage.stat("prepared/once.bin")).toMatchObject({ size: 1 });
    await storage.delete("prepared/once.bin");
  });

  it("builds public addresses from the base it was given, with no extra slash", () => {
    const storage = createR2ObjectStorage({
      ...LOCAL_STORAGE,
      publicBaseUrl: "https://media.example.test",
    });
    expect(storage.publicUrl("a/b.png")).toBe("https://media.example.test/a/b.png");
  });
});
