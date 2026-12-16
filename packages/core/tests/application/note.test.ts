// What an Admin writes about an application (docs/03 §3, D07a).
import { describe, expect, it } from "vitest";
import { applications, ADMIN, HOST, idOf, VOLUNTEER } from "./memory";

describe("adding a support note", () => {
  it("keeps what was written, and records that a note was added, not what it says", async () => {
    const app = applications();
    const id = await app.otherSubmitted();
    const result = await app.notesOn.add(ADMIN, id, "  Phoned; call back Friday  ");
    expect(result).toMatchObject({
      outcome: "added",
      note: { applicationId: id, adminUserId: ADMIN.userId, body: "Phoned; call back Friday" },
    });
    const event = app.events.at(-1);
    expect(event).toMatchObject({
      action: "application.note_added",
      entityType: "application",
      entityId: id,
      actorRole: "admin",
    });
    expect(JSON.stringify(event)).not.toContain("Phoned");
  });

  it.each([
    ["blank", "  ", "required"],
    ["too long", "x".repeat(4001), "too_long"],
  ])("refuses a note that is %s", async (_, typed, problem) => {
    const app = applications();
    const id = await app.otherSubmitted();
    await expect(app.notesOn.add(ADMIN, id, typed)).resolves.toEqual({
      outcome: "refused",
      findings: [{ key: "note", problem }],
    });
    expect(app.notes).toEqual([]);
  });

  it("finds no draft, nor an application that isn't there", async () => {
    const app = applications();
    const draft = await app.drafted();
    await expect(app.notesOn.add(ADMIN, draft, "Note")).resolves.toEqual({ outcome: "none" });
    await expect(app.notesOn.add(ADMIN, idOf(999), "Note")).resolves.toEqual({ outcome: "none" });
    await expect(app.notesOn.add(ADMIN, "not-an-id", "Note")).resolves.toEqual({ outcome: "none" });
  });

  it.each([
    ["nobody signed in", undefined],
    ["a Host", HOST],
    ["a Volunteer", VOLUNTEER],
  ])("is refused to %s", async (_, who) => {
    const app = applications();
    const id = await app.otherSubmitted();
    await expect(app.notesOn.add(who, id, "Note")).resolves.toEqual({ outcome: "denied" });
    expect(app.notes).toEqual([]);
  });
});
