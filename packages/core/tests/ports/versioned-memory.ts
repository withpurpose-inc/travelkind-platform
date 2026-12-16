// The parts of an in-memory repository that every versioned record shares: the
// counts by status and the write that refuses a record changed since it was read.
import { StaleWriteError } from "../../src";

type Versioned = Readonly<{ id: string; version: number; status: string; updatedAt: Date }>;

export function countByStatus<Item extends Versioned>(
  saved: ReadonlyMap<string, Item>,
  reaches: (record: Item) => boolean,
): Partial<Record<Item["status"], number>> {
  const counts: Partial<Record<string, number>> = {};
  for (const one of saved.values()) {
    if (reaches(one)) counts[one.status] = (counts[one.status] ?? 0) + 1;
  }
  return counts as Partial<Record<Item["status"], number>>;
}

export function updateVersioned<Item extends Versioned, Change>(
  saved: Map<string, Item>,
  read: Item,
  change: Change,
  now: () => Date,
): Item {
  if (saved.get(read.id)?.version !== read.version) throw new StaleWriteError();
  const changed = { ...read, ...change, version: read.version + 1, updatedAt: now() };
  saved.set(read.id, changed);
  return changed;
}

// As a page would send it back: the record as it now is.
export function shownOf<Item extends Versioned>(saved: ReadonlyMap<string, Item>) {
  const current = (id: string) => saved.get(id)!;
  return { current, shown: (id: string) => ({ id, recordVersion: current(id).version }) };
}
