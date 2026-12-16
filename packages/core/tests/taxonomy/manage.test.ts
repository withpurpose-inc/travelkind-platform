// Admin keeping the lists of terms, and what is offered now (docs/03 §4).
import { describe, expect, it } from "vitest";
import { FIELD_TYPE_RULES, manageTaxonomy, type Actor } from "../../src";
import { actor, ADMIN, HOST } from "../organisation/memory";
import { term, termsMemory } from "./memory";

const NOT_ADMINS: ReadonlyArray<readonly [string, Actor | undefined]> = [
  ["nobody signed in", undefined],
  ["a Host", HOST],
  ["a Volunteer", actor("vee", "volunteer")],
];

import { inMemory } from "../organisation/memory";

function setUp(...held: Parameters<typeof termsMemory>) {
  const memory = inMemory();
  const kept = termsMemory(...held);
  return { ...memory, ...kept, ...manageTaxonomy({ ...memory, terms: kept.terms }) };
}

// What a label may hold: the most of a short text.
const LABEL_MAX = FIELD_TYPE_RULES.short_text.maxLength ?? 0;

describe("adding a term", () => {
  it("holds labels of some length", () => {
    expect(LABEL_MAX).toBeGreaterThan(0);
  });

  it("saves it under a key made from its label, trimmed, and records who added it", async () => {
    const { add, rows, history, events } = setUp();
    const result = await add(ADMIN, "expertise", "  Public health ");
    expect(result).toMatchObject({
      outcome: "added",
      term: { kind: "expertise", key: "public_health", label: "Public health", retired: false },
    });
    expect([...rows.values()]).toHaveLength(1);
    expect(history).toMatchObject([{ changedBy: ADMIN.userId }]);
    expect(events).toMatchObject([
      {
        action: "taxonomy.term_added",
        entityType: "taxonomy_term",
        actorRole: "admin",
        actorUserId: ADMIN.userId,
        after: { kind: "expertise", key: "public_health", label: "Public health", retired: false },
      },
    ]);
  });

  it("never reuses a key, not even of a retired term", async () => {
    const { add } = setUp(term({ retired: true }));
    const result = await add(ADMIN, "expertise", "Health");
    // The label is free (the old term is retired), the key is not.
    expect(result).toMatchObject({ outcome: "added", term: { key: "health_2" } });
  });

  it.each([
    ["", "required"],
    ["   ", "required"],
    ["x".repeat(LABEL_MAX + 1), "too_long"],
    ["two\nlines", "not_one_line"],
  ])("refuses the label %j as %s, and saves nothing", async (label, problem) => {
    const { add, rows, events } = setUp();
    await expect(add(ADMIN, "expertise", label)).resolves.toEqual({ outcome: "invalid", problem });
    expect(rows.size).toBe(0);
    expect(events).toEqual([]);
  });

  it("refuses the words of a term that is offered, whatever the capitals", async () => {
    const { add, rows } = setUp(term());
    await expect(add(ADMIN, "expertise", "hEALTH")).resolves.toEqual({
      outcome: "invalid",
      problem: "duplicate",
    });
    expect(rows.size).toBe(1);
  });

  it("is stale when another term took the key in the same moment", async () => {
    const { add, hooks, rows } = setUp();
    hooks.beforeAdd = () => rows.set("t9", term({ id: "t9" }));
    await expect(add(ADMIN, "expertise", "Health")).resolves.toEqual({ outcome: "stale" });
    expect(rows.size).toBe(1);
  });

  it.each(NOT_ADMINS)("is refused to %s", async (_, who) => {
    const { add, rows, events } = setUp();
    await expect(add(who, "expertise", "Health")).resolves.toEqual({ outcome: "denied" });
    expect(rows.size).toBe(0);
    expect(events).toEqual([]);
  });
});

describe("renaming a term", () => {
  it("changes the label and keeps the key, so that earlier answers still read", async () => {
    const { rename, rows, history, events } = setUp(term());
    const result = await rename(ADMIN, { id: "t1", version: 1 }, " Global health ");
    expect(result).toMatchObject({
      outcome: "changed",
      term: { key: "health", label: "Global health", version: 2 },
    });
    expect(rows.get("t1")).toMatchObject({ key: "health", label: "Global health" });
    expect(history).toMatchObject([{ changedBy: ADMIN.userId, term: { version: 2 } }]);
    expect(events).toMatchObject([{ action: "taxonomy.term_renamed" }]);
  });

  it("changes nothing, and records nothing, when the label is the same", async () => {
    const { rename, events, history } = setUp(term());
    await expect(rename(ADMIN, { id: "t1", version: 1 }, "Health")).resolves.toEqual({
      outcome: "unchanged",
    });
    expect(events).toEqual([]);
    expect(history).toEqual([]);
  });

  it("may change only the capitals of a label", async () => {
    const { rename } = setUp(term());
    await expect(rename(ADMIN, { id: "t1", version: 1 }, "HEALTH")).resolves.toMatchObject({
      outcome: "changed",
    });
  });

  it("refuses the words of another term that is offered, and a bad label", async () => {
    const other = term({ id: "t2", key: "teaching", label: "Teaching" });
    const { rename, rows } = setUp(term(), other);
    await expect(rename(ADMIN, { id: "t1", version: 1 }, "teaching")).resolves.toEqual({
      outcome: "invalid",
      problem: "duplicate",
    });
    await expect(rename(ADMIN, { id: "t1", version: 1 }, " ")).resolves.toEqual({
      outcome: "invalid",
      problem: "required",
    });
    expect(rows.get("t1")?.label).toBe("Health");
  });

  it("may take the words of a retired term", async () => {
    const { rename } = setUp(
      term(),
      term({ id: "t2", key: "teaching", label: "Teaching", retired: true }),
    );
    await expect(rename(ADMIN, { id: "t1", version: 1 }, "Teaching")).resolves.toMatchObject({
      outcome: "changed",
    });
  });

  it("is stale from a page shown before another change, and none for a term not there", async () => {
    const { rename, rows } = setUp(term({ version: 2 }));
    await expect(rename(ADMIN, { id: "t1", version: 1 }, "Other")).resolves.toEqual({
      outcome: "stale",
    });
    await expect(rename(ADMIN, { id: "nope", version: 1 }, "Other")).resolves.toEqual({
      outcome: "none",
    });
    expect(rows.get("t1")?.label).toBe("Health");
  });

  it("is stale when the term changed between reading it and writing", async () => {
    const { rename, hooks, rows } = setUp(term());
    hooks.beforeChange = () => rows.set("t1", term({ version: 2 }));
    await expect(rename(ADMIN, { id: "t1", version: 1 }, "Other")).resolves.toEqual({
      outcome: "stale",
    });
  });

  it.each(NOT_ADMINS)("is refused to %s, whatever is typed", async (_, who) => {
    const { rename, rows } = setUp(term());
    await expect(rename(who, { id: "t1", version: 1 }, "Other")).resolves.toEqual({
      outcome: "denied",
    });
    await expect(rename(who, { id: "t1", version: 1 }, "")).resolves.toEqual({ outcome: "denied" });
    expect(rows.get("t1")?.label).toBe("Health");
  });
});

describe("retiring and restoring a term", () => {
  it("retires it, keeping its key and words, and records it", async () => {
    const { retire, rows, events } = setUp(term());
    await expect(retire(ADMIN, { id: "t1", version: 1 })).resolves.toMatchObject({
      outcome: "changed",
      term: { retired: true, key: "health", label: "Health" },
    });
    expect(rows.get("t1")?.retired).toBe(true);
    expect(events).toMatchObject([{ action: "taxonomy.term_retired", after: { retired: true } }]);
  });

  it("restores it, and records it", async () => {
    const { restore, rows, events } = setUp(term({ retired: true }));
    await expect(restore(ADMIN, { id: "t1", version: 1 })).resolves.toMatchObject({
      outcome: "changed",
      term: { retired: false },
    });
    expect(rows.get("t1")?.retired).toBe(false);
    expect(events).toMatchObject([{ action: "taxonomy.term_restored" }]);
  });

  it("leaves a term that already stands so, recording nothing", async () => {
    const live = setUp(term());
    await expect(live.restore(ADMIN, { id: "t1", version: 1 })).resolves.toEqual({
      outcome: "unchanged",
    });
    const gone = setUp(term({ retired: true }));
    await expect(gone.retire(ADMIN, { id: "t1", version: 1 })).resolves.toEqual({
      outcome: "unchanged",
    });
    expect([...live.events, ...gone.events]).toEqual([]);
  });

  it("refuses to restore a term whose words another term offered now has", async () => {
    const { restore, rows } = setUp(term({ retired: true }), term({ id: "t2", key: "health_2" }));
    await expect(restore(ADMIN, { id: "t1", version: 1 })).resolves.toEqual({
      outcome: "invalid",
      problem: "duplicate",
    });
    expect(rows.get("t1")?.retired).toBe(true);
  });

  it("is stale from an old page, none for no term, and refused to those who are not Admin", async () => {
    const { retire, restore, rows } = setUp(term({ version: 3 }));
    await expect(retire(ADMIN, { id: "t1", version: 2 })).resolves.toEqual({ outcome: "stale" });
    await expect(restore(ADMIN, { id: "nope", version: 1 })).resolves.toEqual({ outcome: "none" });
    for (const [, who] of NOT_ADMINS) {
      await expect(retire(who, { id: "t1", version: 3 })).resolves.toEqual({ outcome: "denied" });
      await expect(restore(who, { id: "t1", version: 3 })).resolves.toEqual({ outcome: "denied" });
    }
    expect(rows.get("t1")?.retired).toBe(false);
  });
});

describe("reading the terms", () => {
  const held = [
    term(),
    term({ id: "t2", key: "teaching", label: "Teaching", retired: true }),
    term({ id: "t3", key: "water", label: "Water" }),
  ];

  it("offers what is not retired to anyone, in the order they were added", async () => {
    const { active } = setUp(...held);
    await expect(active("expertise")).resolves.toEqual([
      { key: "health", label: "Health", retired: false },
      { key: "water", label: "Water", retired: false },
    ]);
  });

  it("lists them all, retired ones too, to Admin alone", async () => {
    const { list } = setUp(...held);
    const listed = await list(ADMIN, "expertise");
    expect(listed).toMatchObject({ outcome: "listed" });
    expect(listed.outcome === "listed" && listed.terms.map(({ id }) => id)).toEqual([
      "t1",
      "t2",
      "t3",
    ]);
    for (const [, who] of NOT_ADMINS) {
      await expect(list(who, "expertise")).resolves.toEqual({ outcome: "denied" });
    }
  });
});
