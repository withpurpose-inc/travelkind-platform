// The conditions and the signatures kept in memory, for the tests of signing.
import type {
  Agreement,
  AgreementDraft,
  AgreementRepository,
  ConditionsRepository,
  ConditionsVersion,
} from "../../src";

const NOW = new Date("2030-01-01T00:00:00Z");

export const version = (changes: Partial<ConditionsVersion> = {}): ConditionsVersion => ({
  id: "c1",
  version: 1,
  label: "2030 v1",
  body: "Some words.",
  publishedAt: NOW,
  isCurrent: true,
  ...changes,
});

export function conditionsMemory(...held: ConditionsVersion[]) {
  const versions = new Map(held.map((one) => [one.id, one]));
  const conditions: ConditionsRepository = {
    async add(_, draft) {
      const made = version({ id: `c${versions.size + 1}`, ...draft });
      if (made.isCurrent) {
        for (const [id, one] of versions) versions.set(id, { ...one, isCurrent: false });
      }
      versions.set(made.id, made);
      return made;
    },
    async current() {
      return [...versions.values()].find(({ isCurrent }) => isCurrent);
    },
    async list() {
      return [...versions.values()].reverse();
    },
    async makeCurrent(_, id) {
      const found = versions.get(id);
      if (!found) return false;
      for (const [other, one] of versions) versions.set(other, { ...one, isCurrent: other === id });
      return true;
    },
  };
  return { conditions, versions };
}

export function agreementsMemory() {
  const signed: AgreementDraft[] = [];
  const agreements: AgreementRepository = {
    async add(_, draft) {
      const twice = signed.some(
        (one) =>
          one.organisationId === draft.organisationId &&
          one.conditionsVersionId === draft.conditionsVersionId,
      );
      if (twice) return undefined;
      signed.push(draft);
      return {
        id: `a${signed.length}`,
        conditionsLabel: "2030 v1",
        signedAt: NOW,
        ...draft,
      } as Agreement;
    },
    async latest(_, organisationId) {
      const found = signed.filter((one) => one.organisationId === organisationId).at(-1);
      return (
        found && ({ id: "a1", conditionsLabel: "2030 v1", signedAt: NOW, ...found } as Agreement)
      );
    },
  };
  return { agreements, signed };
}
