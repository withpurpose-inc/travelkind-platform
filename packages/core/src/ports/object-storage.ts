// Keeping the files people give the app, through whichever provider is configured
// (ADR-04). There are two places. Every upload lands in the private one, which
// is read through short-lived signed links. Approval copies a file to the public
// one, which is read by an address that never changes. A record keeps a file's
// key, never an address: the address is made from the key when it is needed.

// The longest a signed link may last: what the protocol allows, seven days.
export const MAX_LINK_SECONDS = 604_800;
export const MAX_KEY_LENGTH = 200;

// Lower-case words, digits, "-", "_" and "." between "/" folders. No folder or
// file starts with ".", so no key reaches another place, or hides.
const KEY = /^[a-z0-9][a-z0-9_-]*(\.[a-z0-9_-]+)*(\/[a-z0-9][a-z0-9_-]*(\.[a-z0-9_-]+)*)*$/;

export const isStorageKey = (key: string): boolean => key.length <= MAX_KEY_LENGTH && KEY.test(key);

// A folder to list: a key's folders, each followed by "/".
export const isStorageFolder = (folder: string): boolean =>
  folder.endsWith("/") && isStorageKey(folder.slice(0, -1));

export class InvalidStorageKeyError extends Error {
  constructor() {
    super("The storage key is not allowed");
    this.name = "InvalidStorageKeyError";
  }
}

// Stored objects are never overwritten, so approved copies stay as they were.
export class ObjectExistsError extends Error {
  constructor() {
    super("An object is already stored under the key");
    this.name = "ObjectExistsError";
  }
}

export class ObjectMissingError extends Error {
  constructor() {
    super("No object is stored under the key");
    this.name = "ObjectMissingError";
  }
}

// What the provider says of a stored file, as it was written or uploaded.
export type StoredObject = Readonly<{ size: number; contentType: string }>;

// A private file as a listing shows it: when it was last written is how old it is.
export type ListedObject = Readonly<{ key: string; modifiedAt: Date }>;

// How the browser sends a file straight to the private place.
export type UploadTicket = Readonly<{
  url: string;
  method: "PUT";
  // Sent as given: the type is part of what was signed.
  headers: Readonly<Record<string, string>>;
  expiresAt: Date;
}>;

export interface ObjectStorage {
  // A ticket for one upload of one new key, of the type and exactly the size
  // given: both are signed, so that an upload of anything else is refused by the
  // provider. Rejects with ObjectExistsError for a key in use.
  presignUpload(
    key: string,
    options: Readonly<{ contentType: string; size: number; expiresInSeconds: number }>,
  ): Promise<UploadTicket>;
  // The private file: what it is, or nothing where there is none.
  stat(key: string): Promise<StoredObject | undefined>;
  read(key: string): Promise<Uint8Array | undefined>;
  // Rejects with ObjectExistsError for a key in use.
  write(key: string, body: Uint8Array, contentType: string): Promise<void>;
  // Every private file in a folder, and the folders below it, in key order. The
  // folder is a key's folders each followed by "/", such as "media/".
  list(folder: string): AsyncIterable<ListedObject>;
  // Not an error for a key that is already gone.
  delete(key: string): Promise<void>;
  // Under the same key in the public place. Rejects with ObjectMissingError for
  // a file that is not there, and ObjectExistsError for a key in use there.
  copyToPublic(key: string): Promise<void>;
  deletePublic(key: string): Promise<void>;
  // The public address of a file: no signing, and no secret in it.
  publicUrl(key: string): string;
  // A link that reads a private file until it expires.
  signedReadUrl(key: string, expiresInSeconds: number): Promise<string>;
}

// Said once, for every adapter: a key and a time a link lasts that no adapter
// is to act on.
export function assertStorageKey(key: string): void {
  if (!isStorageKey(key)) throw new InvalidStorageKeyError();
}

export function assertStorageFolder(folder: string): void {
  if (!isStorageFolder(folder)) throw new InvalidStorageKeyError();
}

export function assertUploadSize(size: number): void {
  if (!Number.isInteger(size) || size < 1) throw new RangeError("An upload is of at least a byte");
}

export function assertLinkSeconds(seconds: number): void {
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > MAX_LINK_SECONDS) {
    throw new RangeError(`A link lasts from 1 to ${MAX_LINK_SECONDS} seconds`);
  }
}
