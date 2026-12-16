// What the lists offer, and who may read them all (docs/03 §4).
import { describe, expect, it } from "vitest";
import { ADMIN } from "../organisation/memory";
import { term } from "./memory";
import { NOT_ADMINS, setUp } from "./support";

describe("reading the terms", () => {
  const held = [
    term(),
    term({
      id: "00000000-0000-4000-8000-000000000002",
      key: "teaching",
      label: "Teaching",
      retired: true,
    }),
    term({ id: "00000000-0000-4000-8000-000000000003", key: "water", label: "Water" }),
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
      "00000000-0000-4000-8000-000000000001",
      "00000000-0000-4000-8000-000000000002",
      "00000000-0000-4000-8000-000000000003",
    ]);
    for (const [, who] of NOT_ADMINS) {
      await expect(list(who, "expertise")).resolves.toEqual({ outcome: "denied" });
    }
  });
});
