// The in-memory storage as the contract's subject, and what its parts do to it.
import type { FakeObjectStorage } from "../../src/adapters/storage/fake";
import type { StorageSubject } from "./storage-subject";

export const fakeSubject = (fake: FakeObjectStorage): StorageSubject => ({
  storage: fake,
  upload: async (ticket, body, contentType) => fake.upload(ticket, body, contentType),
  fetchSigned: async (url) => fake.fetchSigned(url),
  inPublic: async (key) => fake.inPublic(key),
});
