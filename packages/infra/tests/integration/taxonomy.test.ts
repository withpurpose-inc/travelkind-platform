// The lists Admin keeps, through the services as the app has them: what a Host
// can choose, and what the answers already given keep meaning (docs/03 §4).
import { fieldsOf, joinEntries, type Term } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import {
  admin,
  create,
  current,
  host,
  rows,
  sent,
  services,
  shown,
  useServices,
} from "./placements-fixture";

useServices();

const addTerm = async (label: string): Promise<Term> => {
  const result = await services.taxonomy.add(admin, "expertise", label);
  if (result.outcome !== "added") throw new Error(result.outcome);
  return result.term;
};
const expertise = async () =>
  fieldsOf(await services.forms.form("placement")).find(({ key }) => key === "expertise")!;
const answer = async (id: string, ...keys: string[]) =>
  services.placements.save(host, await shown(id), sent({ expertise: joinEntries(keys) }));

describe("the expertise areas through the services", () => {
  it("are offered by the placement form as Admin adds them, and none before", async () => {
    expect((await expertise()).options).toEqual([]);
    await addTerm("Public health");
    await addTerm("Teaching");
    expect((await expertise()).options).toEqual([
      { key: "public_health", label: "Public health", retired: false },
      { key: "teaching", label: "Teaching", retired: false },
    ]);
    await expect(services.taxonomy.active("expertise")).resolves.toEqual([
      { key: "public_health", label: "Public health", retired: false },
      { key: "teaching", label: "Teaching", retired: false },
    ]);
  });

  it("are chosen by a Host, who cannot choose what is not offered", async () => {
    await addTerm("Teaching");
    const { id } = await create();
    await expect(answer(id, "teaching")).resolves.toMatchObject({ outcome: "saved" });
    expect((await current(id)).placement.answers.expertise).toEqual(["teaching"]);
    await expect(answer(id, "made_up")).resolves.toMatchObject({
      outcome: "refused",
      findings: [{ key: "expertise", problem: "not_a_choice" }],
    });
    expect((await current(id)).placement.answers.expertise).toEqual(["teaching"]);
  });

  it("keep their key and meaning when renamed, and are kept when retired", async () => {
    const term = await addTerm("Teaching");
    const { id } = await create();
    await answer(id, "teaching");
    const renamed = await services.taxonomy.rename(admin, term, "Education");
    expect(renamed).toMatchObject({
      outcome: "changed",
      term: { key: "teaching", label: "Education" },
    });
    const retired = await services.taxonomy.retire(admin, {
      id: term.id,
      version: term.version + 1,
    });
    expect(retired).toMatchObject({ outcome: "changed", term: { retired: true } });

    // Still named on the placement that chose it, no longer chosen afresh.
    expect((await expertise()).options).toEqual([
      { key: "teaching", label: "Education", retired: true },
    ]);
    expect(await services.taxonomy.active("expertise")).toEqual([]);
    expect((await current(id)).placement.answers.expertise).toEqual(["teaching"]);
    await expect(answer(id, "teaching")).resolves.toMatchObject({ outcome: "refused" });
  });

  it("keep every change in the history and the audit log", async () => {
    const term = await addTerm("Teaching");
    await services.taxonomy.rename(admin, term, "Education");
    const history = await rows<{ version: number; label: string; by: string }>(
      `SELECT version, content->>'label' AS label, changed_by AS by FROM content_history
       WHERE subject_type = 'taxonomy_term' ORDER BY version`,
    );
    expect(history).toEqual([
      { version: 1, label: "Teaching", by: admin.userId },
      { version: 2, label: "Education", by: admin.userId },
    ]);
    const events = await rows<{ action: string }>(
      "SELECT action FROM audit_event WHERE entity_type = 'taxonomy_term' ORDER BY at",
    );
    expect(events.map(({ action }) => action)).toEqual([
      "taxonomy.term_added",
      "taxonomy.term_renamed",
    ]);
  });

  it("are changed by an Admin alone", async () => {
    const term = await addTerm("Teaching");
    await expect(services.taxonomy.add(host, "expertise", "Other")).resolves.toEqual({
      outcome: "denied",
    });
    await expect(services.taxonomy.rename(host, term, "Other")).resolves.toEqual({
      outcome: "denied",
    });
    await expect(services.taxonomy.retire(undefined, term)).resolves.toEqual({ outcome: "denied" });
    await expect(services.taxonomy.list(host, "expertise")).resolves.toEqual({ outcome: "denied" });
    expect(await rows("SELECT 1 FROM taxonomy_term")).toHaveLength(1);
  });

  it("are refused a second time under the same words, and a change from an old page", async () => {
    const term = await addTerm("Teaching");
    await expect(services.taxonomy.add(admin, "expertise", "TEACHING")).resolves.toEqual({
      outcome: "invalid",
      problem: "duplicate",
    });
    await services.taxonomy.rename(admin, term, "Education");
    await expect(services.taxonomy.rename(admin, term, "Other")).resolves.toEqual({
      outcome: "stale",
    });
  });
});
