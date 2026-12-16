// Admin renaming, retiring and restoring terms (docs/03 §4).
import { describe, expect, it } from "vitest";
import { ADMIN } from "../organisation/memory";
import { term } from "./memory";
import { NOT_ADMINS, setUp } from "./support";

describe("renaming a term", () => {
  it("changes the label and keeps the key, so that earlier answers still read", async () => {
    const { rename, rows, history, events } = setUp(term());
    const result = await rename(
      ADMIN,
      { id: "00000000-0000-4000-8000-000000000001", version: 1 },
      " Global health ",
    );
    expect(result).toMatchObject({
      outcome: "changed",
      term: { key: "health", label: "Global health", version: 2 },
    });
    expect(rows.get("00000000-0000-4000-8000-000000000001")).toMatchObject({
      key: "health",
      label: "Global health",
    });
    expect(history).toMatchObject([{ changedBy: ADMIN.userId, term: { version: 2 } }]);
    expect(events).toMatchObject([{ action: "taxonomy.term_renamed" }]);
  });

  it("changes nothing, and records nothing, when the label is the same", async () => {
    const { rename, events, history } = setUp(term());
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "Health"),
    ).resolves.toEqual({
      outcome: "unchanged",
    });
    expect(events).toEqual([]);
    expect(history).toEqual([]);
  });

  it("may change only the capitals of a label", async () => {
    const { rename } = setUp(term());
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "HEALTH"),
    ).resolves.toMatchObject({
      outcome: "changed",
    });
  });

  it("refuses the words of another term that is offered, and a bad label", async () => {
    const other = term({
      id: "00000000-0000-4000-8000-000000000002",
      key: "teaching",
      label: "Teaching",
    });
    const { rename, rows } = setUp(term(), other);
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "teaching"),
    ).resolves.toEqual({
      outcome: "invalid",
      problem: "duplicate",
    });
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, " "),
    ).resolves.toEqual({
      outcome: "invalid",
      problem: "required",
    });
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.label).toBe("Health");
  });

  it("may take the words of a retired term", async () => {
    const { rename } = setUp(
      term(),
      term({
        id: "00000000-0000-4000-8000-000000000002",
        key: "teaching",
        label: "Teaching",
        retired: true,
      }),
    );
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "Teaching"),
    ).resolves.toMatchObject({
      outcome: "changed",
    });
  });

  it("is stale from a page shown before another change, and none for a term not there", async () => {
    const { rename, rows } = setUp(term({ version: 2 }));
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "Other"),
    ).resolves.toEqual({
      outcome: "stale",
    });
    await expect(rename(ADMIN, { id: "nope", version: 1 }, "Other")).resolves.toEqual({
      outcome: "none",
    });
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.label).toBe("Health");
  });

  it("is stale when the term changed between reading it and writing", async () => {
    const { rename, hooks, rows } = setUp(term());
    hooks.beforeChange = () =>
      rows.set("00000000-0000-4000-8000-000000000001", term({ version: 2 }));
    await expect(
      rename(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "Other"),
    ).resolves.toEqual({
      outcome: "stale",
    });
  });

  it.each(NOT_ADMINS)("is refused to %s, whatever is typed", async (_, who) => {
    const { rename, rows } = setUp(term());
    await expect(
      rename(who, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, "Other"),
    ).resolves.toEqual({
      outcome: "denied",
    });
    await expect(
      rename(who, { id: "00000000-0000-4000-8000-000000000001", version: 1 }, ""),
    ).resolves.toEqual({ outcome: "denied" });
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.label).toBe("Health");
  });
});

describe("retiring and restoring a term", () => {
  it("retires it, keeping its key and words, and records it", async () => {
    const { retire, rows, events } = setUp(term());
    await expect(
      retire(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }),
    ).resolves.toMatchObject({
      outcome: "changed",
      term: { retired: true, key: "health", label: "Health" },
    });
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.retired).toBe(true);
    expect(events).toMatchObject([{ action: "taxonomy.term_retired", after: { retired: true } }]);
  });

  it("restores it, and records it", async () => {
    const { restore, rows, events } = setUp(term({ retired: true }));
    await expect(
      restore(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }),
    ).resolves.toMatchObject({
      outcome: "changed",
      term: { retired: false },
    });
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.retired).toBe(false);
    expect(events).toMatchObject([{ action: "taxonomy.term_restored" }]);
  });

  it("leaves a term that already stands so, recording nothing", async () => {
    const live = setUp(term());
    await expect(
      live.restore(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }),
    ).resolves.toEqual({
      outcome: "unchanged",
    });
    const gone = setUp(term({ retired: true }));
    await expect(
      gone.retire(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }),
    ).resolves.toEqual({
      outcome: "unchanged",
    });
    expect([...live.events, ...gone.events]).toEqual([]);
  });

  it("refuses to restore a term whose words another term offered now has", async () => {
    const { restore, rows } = setUp(
      term({ retired: true }),
      term({ id: "00000000-0000-4000-8000-000000000002", key: "health_2" }),
    );
    await expect(
      restore(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 1 }),
    ).resolves.toEqual({
      outcome: "invalid",
      problem: "duplicate",
    });
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.retired).toBe(true);
  });

  it("is stale from an old page, none for no term, and refused to those who are not Admin", async () => {
    const { retire, restore, rows } = setUp(term({ version: 3 }));
    await expect(
      retire(ADMIN, { id: "00000000-0000-4000-8000-000000000001", version: 2 }),
    ).resolves.toEqual({ outcome: "stale" });
    await expect(restore(ADMIN, { id: "nope", version: 1 })).resolves.toEqual({ outcome: "none" });
    for (const [, who] of NOT_ADMINS) {
      await expect(
        retire(who, { id: "00000000-0000-4000-8000-000000000001", version: 3 }),
      ).resolves.toEqual({ outcome: "denied" });
      await expect(
        restore(who, { id: "00000000-0000-4000-8000-000000000001", version: 3 }),
      ).resolves.toEqual({ outcome: "denied" });
    }
    expect(rows.get("00000000-0000-4000-8000-000000000001")?.retired).toBe(false);
  });
});
