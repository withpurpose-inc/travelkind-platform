// Admin adding terms to a list (docs/03 §4).
import { describe, expect, it } from "vitest";
import { FIELD_TYPE_RULES } from "../../src";
import { ADMIN } from "../organisation/memory";
import { term } from "./memory";
import { NOT_ADMINS, setUp } from "./support";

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
    hooks.beforeAdd = () =>
      rows.set(
        "00000000-0000-4000-8000-000000000009",
        term({ id: "00000000-0000-4000-8000-000000000009" }),
      );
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
