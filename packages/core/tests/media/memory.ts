// Storage and image reading kept in memory, for the tests of what is done with
// images. The real ones meet contracts of their own in packages/infra.
import {
  assertStorageKey,
  ObjectExistsError,
  UnreadableImageError,
  type ImageProcessor,
  type MediaWork,
  type ObjectStorage,
} from "../../src";

export const bytes = (...values: number[]) => Uint8Array.from(values);

// A file as far as the app looks: its start says what it is, and the last two
// bytes are the stub's width and height.
const SIGNATURES = {
  "image/jpeg": [0xff, 0xd8, 0xff, 0xe0],
  "image/png": [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
} as const;

export const picture = (type: keyof typeof SIGNATURES, width = 40, height = 20) =>
  bytes(...SIGNATURES[type], width, height);

function memoryStorage() {
  const held = new Map<string, { body: Uint8Array; contentType: string }>();
  const tickets: Array<{ key: string; contentType: string; size: number; seconds: number }> = [];
  const storage = {
    async presignUpload(key, { contentType, size, expiresInSeconds }) {
      tickets.push({ key, contentType, size, seconds: expiresInSeconds });
      return {
        url: `https://storage.example.test/${key}`,
        method: "PUT" as const,
        headers: { "content-type": contentType },
        expiresAt: new Date(0),
      };
    },
    async stat(key) {
      assertStorageKey(key);
      const found = held.get(key);
      return found && { size: found.body.length, contentType: found.contentType };
    },
    async read(key) {
      assertStorageKey(key);
      return held.get(key)?.body;
    },
    async write(key, body, contentType) {
      assertStorageKey(key);
      if (held.has(key)) throw new ObjectExistsError();
      held.set(key, { body, contentType });
    },
    async delete(key) {
      assertStorageKey(key);
      held.delete(key);
    },
    async signedReadUrl(key, seconds) {
      assertStorageKey(key);
      return `https://storage.example.test/shown/${key}?for=${seconds}`;
    },
  } as Pick<
    ObjectStorage,
    "presignUpload" | "stat" | "read" | "write" | "delete" | "signedReadUrl"
  >;
  return {
    storage: storage as ObjectStorage,
    held,
    tickets,
    // What a browser does with a ticket.
    put: (key: string, body: Uint8Array, contentType: string) =>
      void held.set(key, { body, contentType }),
    keys: () => [...held.keys()].sort(),
  };
}

// Reads the stub's pictures: the type from the start, the size from the end.
const stubImages = (): ImageProcessor => ({
  async inspect(file) {
    const type = (Object.entries(SIGNATURES).find(([, start]) =>
      start.every((byte, at) => file[at] === byte),
    ) ?? [undefined])[0];
    if (!type || file.length < 2) return undefined;
    return { type, width: file[file.length - 2], height: file[file.length - 1] };
  },
  async render(file, widths) {
    const facts = await this.inspect(file);
    if (!facts) throw new UnreadableImageError();
    return widths.map((width) => {
      const made = width ? Math.min(width / 10, facts.width) : facts.width;
      const height = Math.round((facts.height * made) / facts.width);
      return { width: made, height, bytes: bytes(...file.slice(0, -2), made, height) };
    });
  },
});

export function mediaWork(newId = () => "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60") {
  const memory = memoryStorage();
  const work: MediaWork = { storage: memory.storage, images: stubImages(), newId };
  return { ...memory, work };
}
