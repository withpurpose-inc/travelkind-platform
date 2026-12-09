// What every adapter of core's ObjectStorage must do (ADR-04).
import { randomUUID } from "node:crypto";
import {
  InvalidStorageKeyError,
  MAX_LINK_SECONDS,
  ObjectExistsError,
  ObjectMissingError,
  type ObjectStorage,
  type UploadTicket,
} from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "./contract";

export type StorageSubject = Readonly<{
  storage: ObjectStorage;
  // What a browser does with a ticket: whether the upload was taken.
  upload: (ticket: UploadTicket, body: Uint8Array, contentType: string) => Promise<boolean>;
  // What a signed link reads, where it reads anything.
  fetchSigned: (url: string) => Promise<Uint8Array | undefined>;
  // What is in the public place under a key.
  inPublic: (key: string) => Promise<Uint8Array | undefined>;
}>;

// A key no other case has used, since the provider may be shared.
const newKey = () => `contract/${randomUUID()}.bin`;
// Every byte value, so that nothing is taken for text on the way.
const BYTES = Uint8Array.from({ length: 256 }, (_, value) => value);
const OTHER = Uint8Array.from([9, 8, 7]);
const TYPE = "image/png";
const WEEK_AND_A_SECOND = MAX_LINK_SECONDS + 1;
const NOT_KEYS = [
  "",
  "/absolute",
  "../outside",
  "folder/../outside",
  "folder//empty",
  ".hidden",
  "folder/.hidden",
  "UPPER.png",
  "space in.png",
  "trailing/",
  `${"a".repeat(201)}`,
];

const same = (found: Uint8Array | undefined, expected: Uint8Array) =>
  expect(found && [...found]).toEqual([...expected]);

// A key, and a link to send BYTES to it as the type they are.
async function signedFor(storage: StorageSubject["storage"]) {
  const key = newKey();
  const ticket = await storage.presignUpload(key, {
    contentType: TYPE,
    size: BYTES.byteLength,
    expiresInSeconds: 60,
  });
  return { key, ticket };
}

export const STORAGE_CASES: ReadonlyArray<ContractCase<StorageSubject>> = [
  {
    name: "reads back what was written, byte for byte, and says what it is",
    async run({ storage }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      same(await storage.read(key), BYTES);
      expect(await storage.stat(key)).toEqual({ size: BYTES.byteLength, contentType: TYPE });
    },
  },
  {
    name: "finds nothing at a key that holds nothing",
    async run({ storage }) {
      const key = newKey();
      expect(await storage.read(key)).toBeUndefined();
      expect(await storage.stat(key)).toBeUndefined();
    },
  },
  {
    name: "never overwrites: refuses a key in use and keeps what was there",
    async run({ storage }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      await expect(storage.write(key, OTHER, "text/plain")).rejects.toBeInstanceOf(
        ObjectExistsError,
      );
      same(await storage.read(key), BYTES);
      expect(await storage.stat(key)).toMatchObject({ contentType: TYPE });
    },
  },
  {
    name: "deletes a file, and does not mind one that is already gone",
    async run({ storage }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      await storage.delete(key);
      expect(await storage.read(key)).toBeUndefined();
      await expect(storage.delete(key)).resolves.toBeUndefined();
    },
  },
  {
    name: "copies a file to the public place, and keeps the private one",
    async run({ storage, inPublic }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      await storage.copyToPublic(key);
      same(await inPublic(key), BYTES);
      same(await storage.read(key), BYTES);
    },
  },
  {
    name: "refuses to copy over a public file, and keeps it as it was",
    async run({ storage, inPublic }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      await storage.copyToPublic(key);
      await storage.delete(key);
      await storage.write(key, OTHER, TYPE);
      await expect(storage.copyToPublic(key)).rejects.toBeInstanceOf(ObjectExistsError);
      same(await inPublic(key), BYTES);
    },
  },
  {
    name: "refuses to copy a file that is not there",
    async run({ storage, inPublic }) {
      const key = newKey();
      await expect(storage.copyToPublic(key)).rejects.toBeInstanceOf(ObjectMissingError);
      expect(await inPublic(key)).toBeUndefined();
    },
  },
  {
    name: "deletes a public copy and not the private file, and does not mind one that is gone",
    async run({ storage, inPublic }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      await storage.copyToPublic(key);
      await storage.deletePublic(key);
      expect(await inPublic(key)).toBeUndefined();
      same(await storage.read(key), BYTES);
      await expect(storage.deletePublic(key)).resolves.toBeUndefined();
    },
  },
  {
    name: "gives an upload ticket for the private place, as the type was signed",
    async run({ storage, upload }) {
      const key = newKey();
      const before = Date.now();
      const ticket = await storage.presignUpload(key, {
        contentType: TYPE,
        size: BYTES.byteLength,
        expiresInSeconds: 60,
      });
      expect(ticket.method).toBe("PUT");
      expect(ticket.expiresAt.getTime()).toBeGreaterThan(before);
      expect(ticket.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + 60_000);
      expect(await upload(ticket, BYTES, TYPE)).toBe(true);
      same(await storage.read(key), BYTES);
      expect(await storage.stat(key)).toEqual({ size: BYTES.byteLength, contentType: TYPE });
    },
  },
  {
    name: "takes no upload of another type than the ticket was signed for",
    async run({ storage, upload }) {
      const { key, ticket } = await signedFor(storage);
      expect(await upload(ticket, BYTES, "text/html")).toBe(false);
      expect(await storage.read(key)).toBeUndefined();
    },
  },
  {
    name: "takes no upload of another size than the ticket was signed for",
    async run({ storage, upload }) {
      const { key, ticket } = await signedFor(storage);
      expect(await upload(ticket, OTHER, TYPE)).toBe(false);
      expect(await upload(ticket, new Uint8Array(BYTES.byteLength + 1), TYPE)).toBe(false);
      expect(await storage.read(key)).toBeUndefined();
      expect(await upload(ticket, BYTES, TYPE)).toBe(true);
    },
  },
  {
    name: "gives no ticket for a size that is not a whole number of bytes above nothing",
    async run({ storage }) {
      for (const size of [0, -1, 1.5, Number.NaN]) {
        await expect(
          storage.presignUpload(newKey(), { contentType: TYPE, size, expiresInSeconds: 60 }),
        ).rejects.toBeInstanceOf(RangeError);
      }
    },
  },
  {
    name: "gives no ticket for a key in use",
    async run({ storage }) {
      const key = newKey();
      await storage.write(key, BYTES, TYPE);
      await expect(
        storage.presignUpload(key, {
          contentType: TYPE,
          size: BYTES.byteLength,
          expiresInSeconds: 60,
        }),
      ).rejects.toBeInstanceOf(ObjectExistsError);
    },
  },
  {
    name: "signs a link that reads a private file, and no more than that file",
    async run({ storage, fetchSigned }) {
      const key = newKey();
      const other = newKey();
      await storage.write(key, BYTES, TYPE);
      await storage.write(other, OTHER, TYPE);
      const link = await storage.signedReadUrl(key, 60);
      same(await fetchSigned(link), BYTES);
      expect(link).not.toBe(await storage.signedReadUrl(other, 60));
    },
  },
  {
    name: "gives a public address from the key alone, with nothing signed in it",
    async run({ storage }) {
      const key = newKey();
      const address = new URL(storage.publicUrl(key));
      expect(address.pathname.endsWith(`/${key}`)).toBe(true);
      expect(address.search).toBe("");
      expect(address.username + address.password).toBe("");
    },
  },
  {
    name: "refuses a key that could reach elsewhere, whatever it is asked to do",
    async run({ storage }) {
      for (const key of NOT_KEYS) {
        const asked = [
          storage.write(key, OTHER, TYPE),
          storage.read(key),
          storage.stat(key),
          storage.delete(key),
          storage.copyToPublic(key),
          storage.deletePublic(key),
          storage.signedReadUrl(key, 60),
          storage.presignUpload(key, {
            contentType: TYPE,
            size: BYTES.byteLength,
            expiresInSeconds: 60,
          }),
          Promise.resolve().then(() => storage.publicUrl(key)),
        ];
        await Promise.all(
          asked.map((each) => expect(each).rejects.toBeInstanceOf(InvalidStorageKeyError)),
        );
      }
    },
  },
  {
    name: "refuses a link that lasts no time, or longer than the most a provider allows",
    async run({ storage }) {
      const key = newKey();
      for (const seconds of [0, -1, 1.5, WEEK_AND_A_SECOND]) {
        await expect(storage.signedReadUrl(key, seconds)).rejects.toThrow();
        await expect(
          storage.presignUpload(key, {
            contentType: TYPE,
            size: BYTES.byteLength,
            expiresInSeconds: seconds,
          }),
        ).rejects.toThrow();
      }
    },
  },
];
