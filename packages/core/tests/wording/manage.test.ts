// The wording of the forms, and Admin changing it.
import { describe, expect, it } from "vitest";
import { WORDING_LIMITS, type Actor, type WordingTarget } from "../../src";
import { actor, ADMIN, HOST } from "../organisation/memory";
import { FIELD, FORM, GUIDED, SECTION, field, override, section, setUp } from "./support";

describe("a form as Hosts see it", () => {
  it("has its default wording where nothing was changed", async () => {
    await expect(setUp().form("organisation_details")).resolves.toEqual(FORM);
  });

  it("has the wording Admin set, a piece at a time, and the default for the rest", async () => {
    const { form } = setUp(
      override(section, { label: "New section" }),
      override(field, { label: "New label", guidance: "New guidance" }),
    );
    const shown = await form("organisation_details");
    expect(shown.sections[0].wording).toEqual({ ...SECTION.wording, label: "New section" });
    expect(shown.sections[0].fields[0].wording).toEqual({
      ...FIELD.wording,
      label: "New label",
      guidance: "New guidance",
    });
    // Nothing else is touched, and what the form requires is as it was.
    expect(shown.sections[1]).toEqual(FORM.sections[1]);
    expect(shown.sections[0].fields[1]).toEqual(SECTION.fields[1]);
    expect(shown.version).toBe(FORM.version);
  });

  it("keeps a prompt apart, and a section apart from a field of the same key", async () => {
    const same = { ...field, target: "section" as const, targetKey: FIELD.key };
    const { form } = setUp(
      override(field, { prompt: "New prompt" }),
      override(same, { label: "Not a field" }),
    );
    const shown = await form("organisation_details");
    expect(shown.sections[0].fields[0].wording).toEqual({ ...FIELD.wording, prompt: "New prompt" });
    expect(shown.sections[0].wording).toEqual(SECTION.wording);
  });

  it("ignores wording for something the form has no more", async () => {
    const gone = { ...field, targetKey: "retired_field" };
    await expect(
      setUp(override(gone, { label: "Old" })).form("organisation_details"),
    ).resolves.toEqual(FORM);
  });
});

describe("changing the wording", () => {
  const typed = { label: "  A better label ", prompt: "A better prompt", guidance: "Some help" };

  it("saves it, trimmed, and records who changed it", async () => {
    const { change, rows, events, history } = setUp();
    await expect(change(ADMIN, { target: field, version: 0, typed })).resolves.toEqual({
      outcome: "changed",
    });
    expect([...rows.values()]).toMatchObject([
      { ...field, label: "A better label", prompt: "A better prompt", guidance: "Some help" },
    ]);
    expect(history).toMatchObject([{ changedBy: ADMIN.userId }]);
    expect(events).toMatchObject([
      { actorRole: "admin", actorUserId: ADMIN.userId, action: "wording.changed" },
    ]);
  });

  it("changes what was changed before, once more", async () => {
    const { change, rows } = setUp(override(field, { label: "First" }));
    await change(ADMIN, { target: field, version: 1, typed: { label: "Second" } });
    expect([...rows.values()]).toMatchObject([{ label: "Second", version: 2 }]);
    expect(rows.get(`organisation_details:field:${FIELD.key}`)?.prompt).toBeUndefined();
  });

  it("keeps the default for a piece left blank or typed as it is", async () => {
    const { change, rows } = setUp();
    const guided = { ...field, targetKey: GUIDED!.key };
    await change(ADMIN, {
      target: guided,
      version: 0,
      typed: { label: "Mine", prompt: "  ", guidance: GUIDED!.wording.guidance },
    });
    const [saved] = [...rows.values()];
    expect(saved).toMatchObject({ label: "Mine" });
    expect(saved.prompt).toBeUndefined();
    expect(saved.guidance).toBeUndefined();
  });

  it("changes nothing, and records nothing, when it comes to what is there", async () => {
    const { change, rows, events, history } = setUp(override(field, { label: "Same" }));
    await expect(
      change(ADMIN, { target: field, version: 1, typed: { label: "Same" } }),
    ).resolves.toEqual({ outcome: "unchanged" });
    // Typed as the default, with nothing set: there is nothing to keep.
    await expect(
      setUp().change(ADMIN, { target: field, version: 0, typed: { label: FIELD.wording.label } }),
    ).resolves.toEqual({ outcome: "unchanged" });
    expect(rows.get(`organisation_details:field:${FIELD.key}`)?.version).toBe(1);
    expect(history).toEqual([]);
    expect(events).toEqual([]);
  });

  it("gives a section a label and guidance, and no prompt", async () => {
    const { change, rows } = setUp();
    await change(ADMIN, {
      target: section,
      version: 0,
      typed: { label: "Renamed", prompt: "Ignored", guidance: "Help" },
    });
    const [saved] = [...rows.values()];
    expect(saved).toMatchObject({ label: "Renamed", guidance: "Help" });
    expect(saved.prompt).toBeUndefined();
  });

  it.each<[string, Record<string, string>, string, string]>([
    ["no label", { label: "  " }, "label", "required"],
    ["a label of several lines", { label: "One\nTwo" }, "label", "not_one_line"],
    ["a label too long", { label: "x".repeat(WORDING_LIMITS.label! + 1) }, "label", "too_long"],
    [
      "a label with characters no one can read",
      { label: "a\u0000b" },
      "label",
      "unreadable_characters",
    ],
    [
      "a prompt too long",
      { label: "Fine", prompt: "x".repeat(WORDING_LIMITS.prompt! + 1) },
      "prompt",
      "too_long",
    ],
    ["a prompt of several lines", { label: "Fine", prompt: "a\nb" }, "prompt", "not_one_line"],
    [
      "guidance too long",
      { label: "Fine", guidance: "x".repeat(WORDING_LIMITS.guidance! + 1) },
      "guidance",
      "too_long",
    ],
  ])("refuses %s, and changes nothing", async (_, entered, part, problem) => {
    const { change, rows, events } = setUp();
    await expect(change(ADMIN, { target: field, version: 0, typed: entered })).resolves.toEqual({
      outcome: "invalid",
      part,
      problem,
    });
    expect(rows.size).toBe(0);
    expect(events).toEqual([]);
  });

  it("takes the longest wording it allows, and guidance of several lines", async () => {
    const { change, rows } = setUp();
    await change(ADMIN, {
      target: field,
      version: 0,
      typed: {
        label: "x".repeat(WORDING_LIMITS.label!),
        guidance: `${"y".repeat(100)}\r\nSecond line`,
      },
    });
    const [saved] = [...rows.values()];
    expect(saved.label).toHaveLength(WORDING_LIMITS.label!);
    expect(saved.guidance).toBe(`${"y".repeat(100)}\nSecond line`);
  });

  it("is refused where it was based on an older version, or on none", async () => {
    const { change, rows, events } = setUp(override(field, { label: "Current", version: 3 }));
    for (const version of [0, 2, 4]) {
      await expect(change(ADMIN, { target: field, version, typed })).resolves.toEqual({
        outcome: "stale",
      });
    }
    expect([...rows.values()]).toMatchObject([{ label: "Current", version: 3 }]);
    expect(events).toEqual([]);
  });

  it("is refused where someone saved the first change in the same moment", async () => {
    const { change, hooks, rows } = setUp();
    hooks.beforeAdd = () => rows.set(`organisation_details:field:${FIELD.key}`, override(field));
    await expect(change(ADMIN, { target: field, version: 0, typed })).resolves.toEqual({
      outcome: "stale",
    });
  });

  it("is refused where someone changed it between being read and being written", async () => {
    const { change, hooks, rows, events } = setUp(override(field, { label: "Mine" }));
    hooks.beforeChange = () =>
      rows.set(`organisation_details:field:${FIELD.key}`, override(field, { version: 2 }));
    await expect(change(ADMIN, { target: field, version: 1, typed })).resolves.toEqual({
      outcome: "stale",
    });
    expect(events).toEqual([]);
  });

  it("lets a failure that is no stale write through", async () => {
    const { change, hooks } = setUp(override(field));
    hooks.beforeChange = () => {
      throw new Error("the database is gone");
    };
    await expect(change(ADMIN, { target: field, version: 1, typed })).rejects.toThrow("gone");
  });

  it.each<[string, WordingTarget]>([
    ["a key the form has not", { ...field, targetKey: "no_such_field" }],
    ["a field named as a section", { ...section, targetKey: FIELD.key }],
    ["a section named as a field", { ...field, targetKey: SECTION.key }],
  ])("finds nothing to change for %s", async (_, target) => {
    const { change, rows } = setUp();
    await expect(change(ADMIN, { target, version: 0, typed })).resolves.toEqual({
      outcome: "none",
    });
    expect(rows.size).toBe(0);
  });

  it.each<[string, Actor | undefined]>([
    ["nobody", undefined],
    ["a Host", HOST],
    ["a Volunteer", actor("v", "volunteer")],
    ["an Admin whose address is not shown to be theirs", { ...ADMIN, emailVerified: false }],
  ])("is refused to %s, and nothing changes", async (_, who) => {
    const { change, reset, editable, rows, events } = setUp(override(field, { label: "Kept" }));
    await expect(change(who, { target: field, version: 1, typed })).resolves.toEqual({
      outcome: "denied",
    });
    await expect(reset(who, { target: field, version: 1 })).resolves.toEqual({ outcome: "denied" });
    await expect(editable(who, "organisation_details")).resolves.toEqual({ outcome: "denied" });
    expect([...rows.values()]).toMatchObject([{ label: "Kept", version: 1 }]);
    expect(events).toEqual([]);
  });
});
