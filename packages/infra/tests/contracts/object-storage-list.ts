// What every adapter of core's ObjectStorage must do when asked what it holds.
import { randomUUID } from "node:crypto";
import { InvalidStorageKeyError, type ListedObject, type ObjectStorage } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "./contract";
import type { StorageSubject } from "./storage-subject";

const BODY = Uint8Array.from([1, 2, 3]);
const TYPE = "image/png";
// What a provider's clock may differ from this one's by.
const SKEW_MS = 60_000;
const NOT_FOLDERS = ["", "media", "/media/", "../", "A/", "a//", "a/../", ".hidden/"];

// A folder no other case has used, since the provider may be shared.
const newFolder = () => `contract/${randomUUID()}/`;

async function listed(storage: ObjectStorage, folder: string): Promise<ListedObject[]> {
  const found: ListedObject[] = [];
  for await (const each of storage.list(folder)) found.push(each);
  return found;
}

export const LIST_CASES: ReadonlyArray<ContractCase<StorageSubject>> = [
  {
    name: "lists the private files in a folder and below it, in key order, and when each was written",
    async run({ storage }) {
      const folder = newFolder();
      const keys = [`${folder}b.bin`, `${folder}a.bin`, `${folder}below/c.bin`];
      const other = `${newFolder()}d.bin`;
      const before = Date.now();
      for (const key of [...keys, other]) await storage.write(key, BODY, TYPE);
      const found = await listed(storage, folder);
      expect(found.map(({ key }) => key)).toEqual([...keys].sort());
      for (const { modifiedAt } of found) {
        expect(modifiedAt.getTime()).toBeGreaterThanOrEqual(before - SKEW_MS);
        expect(modifiedAt.getTime()).toBeLessThanOrEqual(Date.now() + SKEW_MS);
      }
    },
  },
  {
    name: "lists a folder and not the folders whose names only start the same",
    async run({ storage }) {
      const folder = newFolder();
      await storage.write(`${folder}in.bin`, BODY, TYPE);
      await storage.write(`${folder.slice(0, -1)}-more/out.bin`, BODY, TYPE);
      expect((await listed(storage, folder)).map(({ key }) => key)).toEqual([`${folder}in.bin`]);
    },
  },
  {
    name: "lists nothing for a folder that holds nothing, nor for what was deleted, nor public copies",
    async run({ storage }) {
      const folder = newFolder();
      expect(await listed(storage, folder)).toEqual([]);
      const key = `${folder}gone.bin`;
      await storage.write(key, BODY, TYPE);
      await storage.copyToPublic(key);
      await storage.delete(key);
      expect(await listed(storage, folder)).toEqual([]);
    },
  },
  {
    name: "refuses a folder that is not one, however it is asked for",
    async run({ storage }) {
      for (const folder of NOT_FOLDERS) {
        await expect(listed(storage, folder)).rejects.toBeInstanceOf(InvalidStorageKeyError);
      }
    },
  },
];
