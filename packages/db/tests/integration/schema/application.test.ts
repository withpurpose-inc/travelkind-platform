// What the database itself refuses of applications and the notes on them
// (docs/03 §3).
import { APPLICATION_STATUSES } from "@travelkind/core";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { application, applicationSupportNote } from "../../../src/schema/application";
import { migratedDatabase } from "./migrated";
import { addApplication, addPublishedPlacement } from "./application-rows";

const database = migratedDatabase();

const SENT = { status: "submitted", submittedAt: new Date() } as const;

describe("a new application", () => {
  it("is a draft, with a number of its own and nothing decided", async () => {
    const { id } = await database.addUser();
    const first = await database.write((session) => addApplication(session, { volunteerId: id }));
    const second = await database.write((session) => addApplication(session, { volunteerId: id }));
    expect(first).toMatchObject({
      status: "draft",
      version: 1,
      submittedAt: null,
      hostDecidedAt: null,
      volunteerDecidedAt: null,
      decisionMessage: null,
    });
    expect(second.number).toBeGreaterThan(first.number);
  });

  it("cannot be given a number", async () => {
    const { id } = await database.addUser();
    const { number } = await database.write((session) =>
      addApplication(session, { volunteerId: id }),
    );
    await expect(
      query(database.url(), `UPDATE application SET number = ${number + 100}`),
    ).rejects.toThrow("can only be updated to DEFAULT");
  });
});

describe("a Volunteer's applications", () => {
  it("are one for each placement, whatever came of it", async () => {
    const { id } = await database.addUser();
    const made = await database.write(async (session) => {
      const { placement, submission } = await addPublishedPlacement(session);
      await addApplication(session, {
        volunteerId: id,
        placementId: placement.id,
        placementSubmissionId: submission.id,
      });
      return { placementId: placement.id, placementSubmissionId: submission.id };
    });
    const refused = database.refusal((session) =>
      addApplication(session, { volunteerId: id, ...made, ...SENT, status: "withdrawn" }),
    );
    await expect(refused).resolves.toBe("application_once_per_placement");
  });

  it("may be to as many placements as there are", async () => {
    const { id } = await database.addUser();
    await database.write(async (session) => {
      await addApplication(session, { volunteerId: id });
      await addApplication(session, { volunteerId: id });
    });
  });

  it("are to a version of the placement that was its own", async () => {
    const { id } = await database.addUser();
    const other = await database.write((session) => addPublishedPlacement(session));
    const refused = database.refusal(async (session) => {
      const mine = await addPublishedPlacement(session);
      return addApplication(session, {
        volunteerId: id,
        placementId: mine.placement.id,
        placementSubmissionId: other.submission.id,
      });
    });
    await expect(refused).resolves.toBe("application_placement_submission_own");
  });
});

describe("an application's status", () => {
  it.each(APPLICATION_STATUSES.filter((status) => status !== "draft"))(
    "can be %s once it has been sent",
    async (status) => {
      const { id } = await database.addUser();
      await database.write((session) =>
        addApplication(session, {
          volunteerId: id,
          ...SENT,
          status,
          decisionMessage: "[Why]",
        }),
      );
    },
  );

  it("is one the app knows", async () => {
    const { id } = await database.addUser();
    const refused = database.refusal((session) =>
      addApplication(session, { volunteerId: id, ...SENT, status: "lost" as "draft" }),
    );
    await expect(refused).resolves.toBe("application_status_known");
  });

  it.each([
    ["a draft that has been sent", { status: "draft", submittedAt: new Date() }],
    ["a sent application that never was", { status: "submitted" }],
  ] as const)("is refused as %s", async (_, values) => {
    const { id } = await database.addUser();
    const refused = database.refusal((session) =>
      addApplication(session, { volunteerId: id, ...values }),
    );
    await expect(refused).resolves.toBe("application_sent_unless_draft");
  });

  it("is refused a decision before it was sent", async () => {
    const { id } = await database.addUser();
    const refused = database.refusal((session) =>
      addApplication(session, { volunteerId: id, hostDecidedAt: new Date() }),
    );
    await expect(refused).resolves.toBe("application_decided_when_sent");
  });

  it("is refused 'not selected' without an explanation, and accepts one with", async () => {
    const { id } = await database.addUser();
    const refused = database.refusal((session) =>
      addApplication(session, { volunteerId: id, ...SENT, status: "not_selected" }),
    );
    await expect(refused).resolves.toBe("application_refusal_explained");
    await database.write((session) =>
      addApplication(session, {
        volunteerId: id,
        ...SENT,
        status: "not_selected",
        decisionMessage: "[Why]",
      }),
    );
  });
});

describe("keeping what was sent", () => {
  it("lets a draft be thrown away", async () => {
    const { id } = await database.addUser();
    await database.write((session) => addApplication(session, { volunteerId: id }));
    await query(database.url(), "DELETE FROM application");
    expect(await query(database.url(), "SELECT id FROM application")).toEqual([]);
  });

  it.each(["submitted", "selected", "not_selected", "withdrawn"] as const)(
    "never removes one that is %s",
    async (status) => {
      const { id } = await database.addUser();
      await database.write((session) =>
        addApplication(session, { volunteerId: id, ...SENT, status, decisionMessage: "[Why]" }),
      );
      await expect(query(database.url(), "DELETE FROM application")).rejects.toThrow(
        "rows of application are never changed or removed",
      );
      expect(await query(database.url(), "SELECT id FROM application")).toHaveLength(1);
    },
  );

  it("is not emptied", async () => {
    const { id } = await database.addUser();
    await database.write((session) => addApplication(session, { volunteerId: id }));
    await expect(query(database.url(), "TRUNCATE application CASCADE")).rejects.toThrow(
      "never changed or removed",
    );
  });
});

describe("a support note", () => {
  it("is kept with the application, and the Admin who wrote it", async () => {
    const volunteer = await database.addUser("volunteer@example.test");
    const admin = await database.addUser("admin@example.test");
    const note = await database.write(async (session) => {
      const made = await addApplication(session, { volunteerId: volunteer.id, ...SENT });
      const [added] = await session
        .insert(applicationSupportNote)
        .values({ applicationId: made.id, adminUserId: admin.id, body: "[Note]" })
        .returning();
      return added;
    });
    expect(note).toMatchObject({ adminUserId: admin.id, body: "[Note]" });
    const [kept] = await database.write((session) =>
      session.select().from(application).where(eq(application.id, note.applicationId)),
    );
    expect(kept.status).toBe("submitted");
  });

  it("keeps its application from being removed", async () => {
    const volunteer = await database.addUser("volunteer@example.test");
    const admin = await database.addUser("admin@example.test");
    await database.write(async (session) => {
      const made = await addApplication(session, { volunteerId: volunteer.id });
      await session
        .insert(applicationSupportNote)
        .values({ applicationId: made.id, adminUserId: admin.id, body: "[Note]" });
    });
    await expect(query(database.url(), "DELETE FROM application")).rejects.toThrow(
      "application_support_note_application_id_application_id_fk",
    );
  });
});
