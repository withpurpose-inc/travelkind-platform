// Making versions of the conditions, and choosing the current one.
import { describe, expect, it } from "vitest";
import { manageConditions, type Actor } from "../../src";
import { actor, ADMIN, HOST, inMemory } from "../organisation/memory";
import { conditionsMemory, version } from "../organisation/signing-memory";

function setUp(...held: ReturnType<typeof version>[]) {
  const memory = inMemory();
  const { conditions, versions } = conditionsMemory(...held);
  return { ...memory, versions, ...manageConditions({ ...memory, conditions }) };
}
const draft = { label: " 2030 v2 ", body: "New words.", isCurrent: true };

describe("making a version of the conditions", () => {
  it("saves it, trimmed, takes the current place if asked, and records it", async () => {
    const { make, versions, events } = setUp(version());
    const made = await make(ADMIN, draft);
    expect(made).toMatchObject({ outcome: "made", version: { label: "2030 v2", isCurrent: true } });
    expect([...versions.values()].map(({ isCurrent }) => isCurrent)).toEqual([false, true]);
    expect(events).toMatchObject([
      { actorRole: "admin", actorUserId: ADMIN.userId, action: "conditions.created" },
    ]);
  });

  it("leaves the current one when not asked", async () => {
    const { make, versions } = setUp(version());
    await make(ADMIN, { ...draft, isCurrent: false });
    expect(versions.get("c1")?.isCurrent).toBe(true);
  });

  it.each([{ label: " " }, { body: "\n " }])(
    "refuses no label or no words: %j",
    async (changes) => {
      const { make, versions } = setUp();
      await expect(make(ADMIN, { ...draft, ...changes })).resolves.toEqual({ outcome: "invalid" });
      expect(versions.size).toBe(0);
    },
  );

  it.each<[string, Actor | undefined]>([
    ["nobody", undefined],
    ["a Host", HOST],
    ["a Volunteer", actor("v", "volunteer")],
  ])("is refused to %s", async (_, who) => {
    const { make, list, choose, current, versions } = setUp(version());
    await expect(make(who, draft)).resolves.toEqual({ outcome: "denied" });
    await expect(choose(who, "c1")).resolves.toEqual({ outcome: "denied" });
    await expect(list(who)).resolves.toEqual({ outcome: "denied" });
    await expect(current(who)).resolves.toEqual({ outcome: "denied" });
    expect(versions.size).toBe(1);
  });
});

describe("choosing the current version", () => {
  it("makes it current, and records it", async () => {
    const { choose, versions, events } = setUp(version(), version({ id: "c2", isCurrent: false }));
    await expect(choose(ADMIN, "c2")).resolves.toEqual({ outcome: "chosen" });
    expect([...versions.values()].map(({ isCurrent }) => isCurrent)).toEqual([false, true]);
    expect(events).toMatchObject([{ action: "conditions.made_current", entityId: "c2" }]);
  });

  it("finds nothing for a version that is not there", async () => {
    const { choose, events } = setUp(version());
    await expect(choose(ADMIN, "nope")).resolves.toEqual({ outcome: "none" });
    expect(events).toEqual([]);
  });

  it("lists them newest first for an Admin", async () => {
    const { list } = setUp(version(), version({ id: "c2", isCurrent: false }));
    const listed = await list(ADMIN);
    expect(listed).toMatchObject({ outcome: "listed", versions: [{ id: "c2" }, { id: "c1" }] });
  });
});

describe("whether there is a current version", () => {
  it("is the one Hosts can sign", async () => {
    const { current } = setUp(version({ id: "c1", isCurrent: false }), version({ id: "c2" }));
    await expect(current(ADMIN)).resolves.toMatchObject({
      outcome: "current",
      version: { id: "c2" },
    });
  });

  it.each([[[]], [[version({ isCurrent: false })]]])(
    "is none when nothing is current: %#",
    async (held) => {
      const { current } = setUp(...held);
      await expect(current(ADMIN)).resolves.toEqual({ outcome: "none" });
    },
  );
});
