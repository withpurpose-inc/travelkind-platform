// Storage broken in one way each, to prove the contract notices.
import { ObjectMissingError, type ObjectStorage } from "@travelkind/core";
import { createFakeObjectStorage } from "../../../src/adapters/storage/fake";
import type { Create } from "../contract";
import { fakeSubject } from "../fake-storage-subject";
import type { StorageSubject } from "../storage-subject";

// What a case is given: the fake, with some of what it does changed.
function broken(
  change: (fake: ReturnType<typeof createFakeObjectStorage>) => Partial<ObjectStorage>,
  subject?: (
    base: StorageSubject,
    fake: ReturnType<typeof createFakeObjectStorage>,
  ) => Partial<StorageSubject>,
): Create<StorageSubject> {
  return async () => {
    const fake = createFakeObjectStorage();
    const storage: ObjectStorage = { ...fake, ...change(fake) };
    const base = fakeSubject(fake);
    return { subject: { ...base, storage, ...subject?.(base, fake) } };
  };
}

export const BROKEN_STORAGE: Readonly<Record<string, Create<StorageSubject>>> = {
  "reads back what was written, byte for byte, and says what it is": broken((fake) => ({
    write: (key, body, type) => fake.write(key, body.slice(1), type),
  })),
  "finds nothing at a key that holds nothing": broken((fake) => ({
    read: async (key) => (await fake.read(key)) ?? new Uint8Array(),
  })),
  "never overwrites: refuses a key in use and keeps what was there": broken((fake) => ({
    write: async (key, body, type) => {
      await fake.delete(key);
      return fake.write(key, body, type);
    },
  })),
  "deletes a file, and does not mind one that is already gone": broken(() => ({
    delete: async () => {},
  })),
  "copies a file to the public place, and keeps the private one": broken(() => ({
    copyToPublic: async () => {},
  })),
  "refuses to copy over a public file, and keeps it as it was": broken((fake) => ({
    copyToPublic: async (key) => {
      await fake.deletePublic(key);
      return fake.copyToPublic(key);
    },
  })),
  "refuses to copy a file that is not there": broken((fake) => ({
    copyToPublic: (key) =>
      fake.copyToPublic(key).catch((error) => {
        if (!(error instanceof ObjectMissingError)) throw error;
      }),
  })),
  "deletes a public copy and not the private file, and does not mind one that is gone": broken(
    (fake) => ({
      deletePublic: async (key) => {
        await fake.deletePublic(key);
        await fake.delete(key);
      },
    }),
  ),
  "gives an upload ticket for the private place, as the type was signed": broken((fake) => ({
    presignUpload: async (key, options) => ({
      ...(await fake.presignUpload(key, options)),
      expiresAt: new Date(0),
    }),
  })),
  "takes no upload of another type than the ticket was signed for": broken(
    () => ({}),
    (_, fake) => ({
      upload: async (ticket, body) =>
        fake.upload(ticket, body, ticket.headers["content-type"] ?? ""),
    }),
  ),
  "takes no upload of another size than the ticket was signed for": broken((fake) => ({
    // Signs for a size the contract's other upload has.
    presignUpload: (key, options) => fake.presignUpload(key, { ...options, size: 3 }),
  })),
  "gives no ticket for a size that is not a whole number of bytes above nothing": broken(
    (fake) => ({
      presignUpload: (key, options) =>
        fake.presignUpload(key, { ...options, size: Math.max(1, Math.round(options.size)) }),
    }),
  ),
  "gives no ticket for a key in use": broken((fake) => ({
    presignUpload: (key, options) => fake.presignUpload(`${key}-other`, options),
  })),
  "signs a link that reads a private file, and no more than that file": (() => {
    let first: string | undefined;
    return broken((fake) => ({
      signedReadUrl: async (key, seconds) => (first ??= await fake.signedReadUrl(key, seconds)),
    }));
  })(),
  "gives a public address from the key alone, with nothing signed in it": broken((fake) => ({
    publicUrl: (key) => `${fake.publicUrl(key)}?signature=abc`,
  })),
  "refuses a key that could reach elsewhere, whatever it is asked to do": broken(() => ({
    read: async () => undefined,
  })),
  "refuses a link that lasts no time, or longer than the most a provider allows": broken(
    (fake) => ({ signedReadUrl: (key) => fake.signedReadUrl(key, 60) }),
  ),
  "lists the private files in a folder and below it, in key order, and when each was written":
    broken((fake) => ({
      async *list(folder) {
        for await (const each of fake.list(folder)) {
          yield { ...each, modifiedAt: new Date(0) };
        }
      },
    })),
  "lists a folder and not the folders whose names only start the same": broken((fake) => ({
    async *list(folder) {
      // Matches the folder's name as text, as a prefix does, with no "/" after it.
      for await (const each of fake.list("contract/")) {
        if (each.key.startsWith(folder.slice(0, -1))) yield each;
      }
    },
  })),
  "lists nothing for a folder that holds nothing, nor for what was deleted, nor public copies":
    broken((fake) => ({
      async *list(folder) {
        yield* fake.list(folder);
        if (folder.startsWith("contract/"))
          yield { key: `${folder}ghost.bin`, modifiedAt: new Date() };
      },
    })),
  "refuses a folder that is not one, however it is asked for": broken((fake) => ({
    list: (folder) => fake.list(folder.endsWith("/") ? folder : `${folder}/`),
  })),
};
