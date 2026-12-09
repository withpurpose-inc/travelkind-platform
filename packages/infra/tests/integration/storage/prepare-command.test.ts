// The bucket command, as an operator runs it: built, then run with Node.
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { describe, expect, it } from "vitest";
import { LOCAL_STORAGE as LOCAL } from "../../../../../tools/local-storage";
import { createR2ObjectStorage } from "../../../src/adapters/storage/r2";

const run = promisify(execFile);
const command = path.resolve(import.meta.dirname, "../../../dist/prepare-storage.js");

const environment = (changes: Record<string, string | undefined>) => ({
  PATH: process.env.PATH,
  APP_ENV: "local",
  APP_URL: "http://localhost:3000",
  DATABASE_URL: "postgres://app:pass@localhost:5433/travelkind",
  AUTH_PROVIDER: "fake",
  EMAIL_PROVIDER: "fake",
  JOBS_MODE: "worker",
  STORAGE_PROVIDER: "r2",
  STORAGE_ENDPOINT: LOCAL.endpoint,
  STORAGE_REGION: LOCAL.region,
  STORAGE_ACCESS_KEY_ID: LOCAL.accessKeyId,
  STORAGE_SECRET_ACCESS_KEY: LOCAL.secretAccessKey,
  STORAGE_PRIVATE_BUCKET: LOCAL.privateBucket,
  STORAGE_PUBLIC_BUCKET: LOCAL.publicBucket,
  STORAGE_PUBLIC_BASE_URL: LOCAL.publicBaseUrl,
  ...changes,
});
const start = (changes: Record<string, string | undefined> = {}) =>
  run(process.execPath, [command], { env: environment(changes) });

describe("the bucket command", () => {
  it("makes the buckets, which then take files", async () => {
    const { stdout } = await start();
    expect(stdout).toContain(`${LOCAL.privateBucket} and ${LOCAL.publicBucket} are ready`);
    const key = `command/${crypto.randomUUID()}.bin`;
    const storage = createR2ObjectStorage(LOCAL);
    await storage.write(key, Uint8Array.from([1]), "image/png");
    await storage.delete(key);
  });

  it.each([
    ["no storage", { STORAGE_PROVIDER: undefined }],
    ["the fake", { STORAGE_PROVIDER: "fake" }],
    ["an environment that keeps real files", { APP_ENV: "ci" }],
  ])("refuses to run with %s", async (_, changes) => {
    await expect(start(changes)).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining("Set STORAGE_PROVIDER=r2 and APP_ENV=local"),
    });
  });

  it("fails, saying why, where the server cannot be reached", async () => {
    await expect(start({ STORAGE_ENDPOINT: "http://127.0.0.1:1" })).rejects.toMatchObject({
      code: 1,
    });
  });
});
