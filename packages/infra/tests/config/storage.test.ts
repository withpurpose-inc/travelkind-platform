// The storage settings: unset until something needs files, then complete and safe.
import { describe, expect, it } from "vitest";
import { loadConfig } from "../../src";
import { createObjectStorage } from "../../src/config/storage-adapter";
import { problemsWith } from "./problems";
import { LOCAL, PRODUCTION, without } from "./settings";

const R2 = Object.fromEntries(
  Object.entries(PRODUCTION).filter(([name]) => name.startsWith("STORAGE_")),
);
const STORAGE_NAMES = Object.keys(R2);
const withR2 = (changes: Record<string, string | undefined> = {}) => ({
  ...LOCAL,
  ...R2,
  ...changes,
});
// Every setting but those of storage.
const bare = Object.fromEntries(
  Object.entries(PRODUCTION).filter(([name]) => !name.startsWith("STORAGE_")),
);

describe("storage settings left out", () => {
  it.each(["local", "ci", "staging", "production"])(
    "do not stop %s from starting, and give no storage",
    (APP_ENV) => {
      const settings = { ...bare, APP_ENV };
      expect(problemsWith(settings)).toEqual([]);
      expect(loadConfig(settings).storage).toBeUndefined();
    },
  );

  it("are the same when set to nothing but blanks", () => {
    const blanks = Object.fromEntries(STORAGE_NAMES.map((name) => [name, "  "]));
    expect(loadConfig({ ...bare, ...blanks }).storage).toBeUndefined();
  });
});

describe("storage settings that are set", () => {
  it("need each of the R2 settings but the region", () => {
    for (const name of STORAGE_NAMES.filter(
      (one) => one !== "STORAGE_REGION" && one !== "STORAGE_PROVIDER",
    )) {
      expect(problemsWith(without(withR2(), name))).toEqual(
        expect.arrayContaining([expect.stringContaining(`${name}: `)]),
      );
    }
  });

  it("take auto as the region where none is given", () => {
    expect(loadConfig(without(withR2(), "STORAGE_REGION")).storage).toMatchObject({
      region: "auto",
    });
  });

  it("refuse a provider that is unknown, and list the choices", () => {
    expect(problemsWith(withR2({ STORAGE_PROVIDER: "s3" }))).toEqual([
      "STORAGE_PROVIDER: must be one of r2, fake",
    ]);
  });

  it("cut a slash off the end of the public address, so that keys can be added", () => {
    const { storage } = loadConfig(
      withR2({ STORAGE_PUBLIC_BASE_URL: "https://media.example.test/files//" }),
    );
    expect(storage).toMatchObject({ publicBaseUrl: "https://media.example.test/files" });
  });

  it.each([
    ["STORAGE_ENDPOINT", "account.example.test"],
    ["STORAGE_ENDPOINT", "ftp://account.example.test"],
    ["STORAGE_PUBLIC_BASE_URL", "https://user:pass@media.example.test"],
    ["STORAGE_PUBLIC_BASE_URL", "https://media.example.test/?token=1"],
    ["STORAGE_PUBLIC_BASE_URL", "https://media.example.test/#top"],
  ])("refuse %s of %j", (name, value) => {
    expect(problemsWith(withR2({ [name]: value }))).toEqual([expect.stringContaining(`${name}: `)]);
  });

  it.each(["STORAGE_PRIVATE_BUCKET", "STORAGE_PUBLIC_BUCKET"])(
    "refuse %s that is no bucket name",
    (name) => {
      for (const bad of [
        "ab",
        "Upper-Case",
        "-leading",
        "trailing-",
        "has space",
        "a".repeat(64),
      ]) {
        expect(problemsWith(withR2({ [name]: bad }))).toEqual([
          expect.stringContaining(`${name}: `),
        ]);
      }
    },
  );

  it("refuse one bucket for both, which would copy a file onto itself", () => {
    expect(problemsWith(withR2({ STORAGE_PUBLIC_BUCKET: R2.STORAGE_PRIVATE_BUCKET }))).toEqual([
      "STORAGE_PUBLIC_BUCKET: must not be the private bucket: what is public is copied there",
    ]);
  });

  it("allow http addresses locally and in ci, and refuse them where files are real", () => {
    const http = {
      STORAGE_ENDPOINT: "http://localhost:8333",
      STORAGE_PUBLIC_BASE_URL: "http://localhost:8333/public",
    };
    for (const APP_ENV of ["local", "ci"])
      expect(problemsWith(withR2({ APP_ENV, ...http }))).toEqual([]);
    for (const APP_ENV of ["staging", "production"]) {
      expect(problemsWith({ ...PRODUCTION, APP_ENV, ...http })).toEqual([
        "STORAGE_ENDPOINT: must be https outside local and ci",
        "STORAGE_PUBLIC_BASE_URL: must be https outside local and ci",
      ]);
    }
  });

  it("never repeat a secret in what they say", () => {
    const refused = problemsWith(
      withR2({ STORAGE_SECRET_ACCESS_KEY: undefined, STORAGE_ENDPOINT: "nope" }),
    ).join("\n");
    expect(refused).not.toContain("nope");
  });
});

describe("the fake storage setting", () => {
  it.each(["local", "ci", "staging"])("is allowed in %s", (APP_ENV) => {
    const settings = { ...bare, APP_ENV, STORAGE_PROVIDER: "fake" };
    expect(loadConfig(settings).storage).toEqual({ provider: "fake" });
  });

  it("is refused in production", () => {
    expect(problemsWith({ ...bare, STORAGE_PROVIDER: "fake" })).toEqual([
      "STORAGE_PROVIDER: the fake provider is not allowed in production",
    ]);
  });
});

describe("the configured storage", () => {
  it("is none where none is set", () => {
    expect(createObjectStorage(undefined)).toBeUndefined();
  });

  it("is the fake when asked for, which keeps what it is given", async () => {
    const storage = createObjectStorage({ provider: "fake" })!;
    await storage.write("a/b.png", Uint8Array.from([1]), "image/png");
    expect(await storage.stat("a/b.png")).toEqual({ size: 1, contentType: "image/png" });
  });

  it("is R2 with the public address the settings give", () => {
    const storage = createObjectStorage(loadConfig(withR2()).storage)!;
    expect(storage.publicUrl("a/b.png")).toBe("https://media.example.test/a/b.png");
  });
});
