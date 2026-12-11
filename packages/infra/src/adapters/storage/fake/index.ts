// In-memory file storage, for tests and for machines with no storage server. It
// keeps what the real ones keep, and refuses what they refuse.
import {
  assertLinkSeconds,
  assertStorageFolder,
  assertUploadSize,
  assertStorageKey,
  ObjectExistsError,
  ObjectMissingError,
  type ObjectStorage,
  type StoredObject,
  type UploadTicket,
} from "@travelkind/core";

type Held = Readonly<{ body: Uint8Array; contentType: string; modifiedAt: Date }>;

// The address the fake's links start with: it answers nothing.
export const FAKE_STORAGE_ORIGIN = "https://storage.fake.test";

export type FakeObjectStorage = ObjectStorage &
  Readonly<{
    // What the browser does with a ticket: the upload lands, if the ticket is still good
    // and the content type and size are the ones signed. Returns whether it was taken.
    upload: (ticket: UploadTicket, body: Uint8Array, contentType: string) => boolean;
    // What a signed link reads.
    fetchSigned: (url: string) => Uint8Array | undefined;
    // What is in the public place.
    inPublic: (key: string) => Uint8Array | undefined;
  }>;

type Options = Readonly<{ now?: () => Date; publicBaseUrl?: string }>;

export function createFakeObjectStorage({
  now = () => new Date(),
  publicBaseUrl = `${FAKE_STORAGE_ORIGIN}/public`,
}: Options = {}): FakeObjectStorage {
  const privateFiles = new Map<string, Held>();
  const publicFiles = new Map<string, Held>();
  const tickets = new Map<
    string,
    Readonly<{ key: string; contentType: string; size: number; until: Date }>
  >();
  const links = new Map<string, Readonly<{ key: string; until: Date }>>();
  const copyOf = ({ body, contentType }: Omit<Held, "modifiedAt">): Held => ({
    body: body.slice(),
    contentType,
    modifiedAt: now(),
  });
  const until = (seconds: number) => new Date(now().getTime() + seconds * 1000);
  let issued = 0;

  return {
    async presignUpload(key, { contentType, size, expiresInSeconds }) {
      assertStorageKey(key);
      assertUploadSize(size);
      assertLinkSeconds(expiresInSeconds);
      if (privateFiles.has(key)) throw new ObjectExistsError();
      const expiresAt = until(expiresInSeconds);
      const url = `${FAKE_STORAGE_ORIGIN}/upload/${key}?ticket=${++issued}`;
      tickets.set(url, { key, contentType, size, until: expiresAt });
      return { url, method: "PUT", headers: { "content-type": contentType }, expiresAt };
    },
    upload(ticket, body, contentType) {
      const issuedFor = tickets.get(ticket.url);
      const open = issuedFor && issuedFor.until > now() && !privateFiles.has(issuedFor.key);
      if (!issuedFor || !open) return false;
      if (issuedFor.contentType !== contentType || issuedFor.size !== body.byteLength) return false;
      privateFiles.set(issuedFor.key, copyOf({ body, contentType }));
      return true;
    },
    async stat(key): Promise<StoredObject | undefined> {
      assertStorageKey(key);
      const held = privateFiles.get(key);
      return held && { size: held.body.byteLength, contentType: held.contentType };
    },
    async read(key) {
      assertStorageKey(key);
      return privateFiles.get(key)?.body.slice();
    },
    async write(key, body, contentType) {
      assertStorageKey(key);
      if (privateFiles.has(key)) throw new ObjectExistsError();
      privateFiles.set(key, copyOf({ body, contentType }));
    },
    async *list(folder) {
      assertStorageFolder(folder);
      const inFolder = [...privateFiles].filter(([key]) => key.startsWith(folder));
      for (const [key, { modifiedAt }] of inFolder.sort(([a], [b]) => (a < b ? -1 : 1))) {
        yield { key, modifiedAt };
      }
    },
    async delete(key) {
      assertStorageKey(key);
      privateFiles.delete(key);
    },
    async copyToPublic(key) {
      assertStorageKey(key);
      const held = privateFiles.get(key);
      if (!held) throw new ObjectMissingError();
      if (publicFiles.has(key)) throw new ObjectExistsError();
      publicFiles.set(key, copyOf(held));
    },
    async deletePublic(key) {
      assertStorageKey(key);
      publicFiles.delete(key);
    },
    publicUrl(key) {
      assertStorageKey(key);
      return `${publicBaseUrl}/${key}`;
    },
    async signedReadUrl(key, expiresInSeconds) {
      assertStorageKey(key);
      assertLinkSeconds(expiresInSeconds);
      const url = `${FAKE_STORAGE_ORIGIN}/read/${key}?link=${++issued}`;
      links.set(url, { key, until: until(expiresInSeconds) });
      return url;
    },
    fetchSigned(url) {
      const link = links.get(url);
      return link && link.until > now() ? privateFiles.get(link.key)?.body.slice() : undefined;
    },
    inPublic: (key) => publicFiles.get(key)?.body.slice(),
  };
}
