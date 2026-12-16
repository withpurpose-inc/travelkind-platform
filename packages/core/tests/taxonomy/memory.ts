// Terms kept in memory.
import { isRecordId, StaleWriteError, type Term, type TermRepository } from "../../src";

const NOW = new Date("2030-02-01T00:00:00Z");

export const term = (changes: Partial<Term> = {}): Term => ({
  id: "00000000-0000-4000-8000-000000000001",
  version: 1,
  kind: "expertise",
  key: "health",
  label: "Health",
  retired: false,
  createdAt: NOW,
  updatedAt: NOW,
  ...changes,
});

export function termsMemory(...held: Term[]) {
  const rows = new Map(held.map((each) => [each.id, each]));
  // Every change, with who made it, as the history keeps it.
  const history: Array<{ term: Term; changedBy: string }> = [];
  // Called as a change is made, as another request could be.
  const hooks: { beforeChange?: () => void; beforeAdd?: () => void } = {};
  const terms: TermRepository = {
    async list(_, kind) {
      return [...rows.values()].filter((each) => each.kind === kind);
    },
    async find(_, id) {
      // The database refuses what is not an ID, so a request must not send it.
      if (!isRecordId(id)) throw new Error(`invalid input syntax for type uuid: "${id}"`);
      return rows.get(id);
    },
    async add(_, draft, addedBy) {
      hooks.beforeAdd?.();
      const taken = [...rows.values()].some(
        (each) => each.kind === draft.kind && each.key === draft.key,
      );
      if (taken) return undefined;
      const added = term({
        ...draft,
        id: `00000000-0000-4000-8000-${String(rows.size + 1).padStart(12, "0")}`,
      });
      rows.set(added.id, added);
      history.push({ term: added, changedBy: addedBy });
      return added;
    },
    async change(_, read, change, changedBy) {
      hooks.beforeChange?.();
      if (rows.get(read.id)?.version !== read.version) throw new StaleWriteError();
      const changed = { ...read, ...change, version: read.version + 1 };
      rows.set(read.id, changed);
      history.push({ term: changed, changedBy });
      return changed;
    },
  };
  return { rows, history, hooks, terms };
}
