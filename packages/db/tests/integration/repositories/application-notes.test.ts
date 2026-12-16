// What Admin writes about an application, and who can never see it (docs/03 §3).
import { describe, expect, it } from "vitest";
import {
  database,
  applications,
  ADMIN,
  SENT,
  person,
  find,
  list,
  world,
} from "./application-world";
import { addApplication } from "../schema/application-rows";

describe("support notes", () => {
  it("are kept for the application, the latest first, and for no other", async () => {
    const { sent } = await world();
    const admin = await person("admin");
    const note = (body: string, applicationId = sent.id) =>
      database.run((context) =>
        applications.addNote(context, { applicationId, adminUserId: admin, body }),
      );
    const other = await database.write(async (session) =>
      addApplication(session, { volunteerId: await person("another"), ...SENT }),
    );
    const one = await note("First");
    const two = await note("Second");
    await note("Elsewhere", other.id);
    expect(one).toMatchObject({ applicationId: sent.id, adminUserId: admin, body: "First" });
    const notes = await database.run((context) => applications.notesOf(context, ADMIN, sent.id));
    expect(notes.map(({ body }) => body)).toEqual(["Second", "First"]);
    expect(notes[0].id).toBe(two.id);
  });

  it("are never in what an application is found with", async () => {
    const { first, ours, sent } = await world();
    const admin = await person("admin");
    await database.run((context) =>
      applications.addNote(context, { applicationId: sent.id, adminUserId: admin, body: "Hidden" }),
    );
    for (const scope of [{ kind: "volunteer", userId: first } as const, ours, ADMIN]) {
      expect(JSON.stringify(await find(scope, sent.id))).not.toContain("Hidden");
      expect(JSON.stringify(await list(scope))).not.toContain("Hidden");
    }
  });
});
