// The storage adapter the settings ask for (ADR-04). None where none is set.
import type { ObjectStorage } from "@travelkind/core";
import { FAKE } from "../adapters/fake-provider";
import { createFakeObjectStorage } from "../adapters/storage/fake";
import { createR2ObjectStorage } from "../adapters/storage/r2";
import type { StorageConfig } from "./storage";

export function createObjectStorage(config: StorageConfig): ObjectStorage | undefined {
  if (!config) return undefined;
  return config.provider === FAKE ? createFakeObjectStorage() : createR2ObjectStorage(config);
}
