// Storage and image reading kept in memory, for the tests of what is done with
// images. The real ones meet contracts of their own in packages/infra.
import {
  assertStorageFolder,
  assertStorageKey,
  ObjectExistsError,
  ObjectMissingError,
  UnreadableImageError,
  type ImageProcessor,
  type Media,
  type MediaDraft,
  type MediaRepository,
  type ListedObject,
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
  const held = new Map<string, { body: Uint8Array; contentType: string; modifiedAt: Date }>();
  // What was copied to the public place.
  const shared = new Set<string>();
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
      held.set(key, { body, contentType, modifiedAt: new Date(0) });
    },
    async *list(folder): AsyncGenerator<ListedObject> {
      assertStorageFolder(folder);
      for (const key of [...held.keys()].sort()) {
        if (key.startsWith(folder))
          yield { key, modifiedAt: held.get(key)?.modifiedAt ?? new Date(0) };
      }
    },
    async delete(key) {
      assertStorageKey(key);
      held.delete(key);
    },
    async signedReadUrl(key, seconds) {
      assertStorageKey(key);
      return `https://storage.example.test/shown/${key}?for=${seconds}`;
    },
    async copyToPublic(key) {
      assertStorageKey(key);
      if (!held.has(key)) throw new ObjectMissingError();
      if (shared.has(key)) throw new ObjectExistsError();
      shared.add(key);
    },
    async deletePublic(key) {
      assertStorageKey(key);
      shared.delete(key);
    },
    publicUrl(key) {
      assertStorageKey(key);
      return `https://public.example.test/${key}`;
    },
  } satisfies ObjectStorage;
  return {
    storage: storage as ObjectStorage,
    held,
    shared,
    tickets,
    // What a browser does with a ticket.
    put: (key: string, body: Uint8Array, contentType: string, modifiedAt = new Date(0)) =>
      void held.set(key, { body, contentType, modifiedAt }),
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

export function memoryMedia() {
  const records = new Map<string, Media>();
  // The IDs of images that a submission was sent with.
  const submitted = new Set<string>();
  const repository: MediaRepository = {
    async add(_, draft: MediaDraft) {
      const taken = [...records.values()].some(
        (one) =>
          one.organisationId === draft.organisationId &&
          one.kind === draft.kind &&
          (draft.kind === "logo" ||
            (one.kind === "photo" &&
              one.placementId === draft.placementId &&
              one.slot === draft.slot)),
      );
      if (taken) throw new Error("the place is taken");
      const added = { ...draft, createdAt: new Date(0) } as Media;
      records.set(added.id, added);
      return added;
    },
    async find(_, organisationId, id) {
      const found = records.get(id);
      return found?.organisationId === organisationId ? found : undefined;
    },
    async logoOf(_, organisationId) {
      return [...records.values()].find(
        (one) => one.kind === "logo" && one.organisationId === organisationId,
      ) as (Media & { kind: "logo" }) | undefined;
    },
    async photosOf(_, placementId) {
      return [...records.values()]
        .filter((one) => one.kind === "photo" && one.placementId === placementId)
        .sort((a, b) => (a.kind === "photo" && b.kind === "photo" ? a.slot - b.slot : 0)) as Array<
        Media & { kind: "photo" }
      >;
    },
    async describe(_, id, altText) {
      const found = records.get(id);
      if (found) records.set(id, { ...found, altText });
    },
    async inUse(_, ids) {
      return new Set(ids.filter((id) => records.has(id) || submitted.has(id)));
    },
    async remove(_, id) {
      records.delete(id);
    },
  };
  return { records, repository, submitted };
}

export function mediaWork(newId = () => "0b0e6f0c-5d3a-4a64-9a39-3f1c2d4e5f60") {
  const memory = memoryStorage();
  const work: MediaWork = { storage: memory.storage, images: stubImages(), newId };
  return { ...memory, work };
}
