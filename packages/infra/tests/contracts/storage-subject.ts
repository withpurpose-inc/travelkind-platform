// What the contract of core's ObjectStorage is run against.
import type { ObjectStorage, UploadTicket } from "@travelkind/core";

export type StorageSubject = Readonly<{
  storage: ObjectStorage;
  // What a browser does with a ticket: whether the upload was taken.
  upload: (ticket: UploadTicket, body: Uint8Array, contentType: string) => Promise<boolean>;
  // What a signed link reads, where it reads anything.
  fetchSigned: (url: string) => Promise<Uint8Array | undefined>;
  // What is in the public place under a key.
  inPublic: (key: string) => Promise<Uint8Array | undefined>;
}>;
