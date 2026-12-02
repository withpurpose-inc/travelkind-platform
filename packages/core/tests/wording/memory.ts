// Overrides of the wording kept in memory.
import {
  StaleWriteError,
  type WordingOverride,
  type WordingRepository,
  type WordingTarget,
  type WordingValues,
} from "../../src";

const keyOf = ({ formKey, target, targetKey }: WordingTarget) =>
  `${formKey}:${target}:${targetKey}`;

export function wordingMemory(...held: WordingOverride[]) {
  const rows = new Map(held.map((each) => [keyOf(each), each]));
  // Every version of an override, as it then stood, and who changed it.
  const history: Array<{ override: WordingOverride; changedBy?: string }> = [];
  // Called as a change is made, as another request could be.
  const hooks: { beforeChange?: () => void; beforeAdd?: () => void } = {};
  const wording: WordingRepository = {
    async list(_, formKey) {
      return [...rows.values()].filter((each) => each.formKey === formKey);
    },
    async find(_, target) {
      return rows.get(keyOf(target));
    },
    async add(_, target, values: WordingValues, changedBy) {
      hooks.beforeAdd?.();
      if (rows.has(keyOf(target))) return undefined;
      const added = { ...target, ...values, id: `w${rows.size + 1}`, version: 1 };
      rows.set(keyOf(target), added);
      history.push({ override: added, changedBy });
      return added;
    },
    async change(_, read, values, changedBy) {
      hooks.beforeChange?.();
      const current = rows.get(keyOf(read));
      if (current?.version !== read.version) throw new StaleWriteError();
      const { formKey, target, targetKey, id } = read;
      const changed = { formKey, target, targetKey, id, ...values, version: read.version + 1 };
      rows.set(keyOf(read), changed);
      history.push({ override: changed, changedBy });
      return changed;
    },
  };
  return { rows, history, hooks, wording };
}
