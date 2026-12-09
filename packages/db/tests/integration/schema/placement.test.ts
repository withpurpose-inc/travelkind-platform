// What the database itself refuses of placements and their submissions
// (docs/03 §2).
import { PLACEMENT_DECISIONS, PLACEMENT_STATUSES } from "@travelkind/core";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { placement, placementSubmission } from "../../../src/schema/placement";
import type { Session } from "../../../src/transaction";
import { migratedDatabase } from "./migrated";
import { addPlacement, addSubmission } from "./placement-rows";

const database = migratedDatabase();

// A placement submitted once, and the person who submitted it.
async function submitted() {
  const { id: submittedBy } = await database.addUser();
  return database.write(async (session) => {
    const submission = await addSubmission(session, { submittedBy });
    await session
      .update(placement)
      .set({ status: "submitted", currentSubmissionId: submission.id });
    return { submittedBy, submission };
  });
}

const changing = (values: Partial<typeof placement.$inferInsert>) => (session: Session) =>
  session.update(placement).set(values);

const KEPT = "what was submitted never changes";
const NEVER = "rows of placement_submission are never changed or removed";

describe("a new placement", () => {
  it("is a draft with a number of its own", async () => {
    const first = await database.write(addPlacement);
    const second = await database.write(addPlacement);
    expect(first).toMatchObject({ status: "draft", slug: null, currentSubmissionId: null });
    expect(second.number).toBeGreaterThan(first.number);
  });

  it("cannot be given a number", async () => {
    const { number } = await database.write(addPlacement);
    await expect(
      query(database.url(), `UPDATE placement SET number = ${number + 100}`),
    ).rejects.toThrow("can only be updated to DEFAULT");
  });
});

describe("a submission", () => {
  it.each([
    ["rewritten", `UPDATE placement_submission SET answers = '{}'`, KEPT],
    ["redated", "UPDATE placement_submission SET submitted_at = now() + interval '1 day'", KEPT],
    ["given another form version", "UPDATE placement_submission SET field_set_version = 9", KEPT],
    ["given other images", `UPDATE placement_submission SET media_snapshot = '[{}]'`, KEPT],
    ["removed", "DELETE FROM placement_submission", NEVER],
    ["emptied", "TRUNCATE placement_submission CASCADE", NEVER],
  ])("is never %s", async (_, statement, reason) => {
    await submitted();
    await expect(query(database.url(), statement)).rejects.toThrow(reason);
  });

  it.each(PLACEMENT_DECISIONS)("takes what was said and decided: %s", async (decision) => {
    const { submittedBy } = await submitted();
    await database.write((session) =>
      session.update(placementSubmission).set({
        decision,
        decidedBy: submittedBy,
        decidedAt: new Date(),
        messageToHost: "[Message]",
        internalNote: "[Note]",
      }),
    );
  });

  it.each([
    ["a decision nobody made", { decision: "approved" }, "placement_submission_decided"],
    ["a date without a decision", { decidedAt: new Date(0) }, "placement_submission_decided"],
  ])("refuses %s", async (_, values, constraint) => {
    await submitted();
    const refused = database.refusal((session) =>
      session.update(placementSubmission).set(values as { decision: "approved" }),
    );
    await expect(refused).resolves.toBe(constraint);
  });

  it("refuses a decision of its own", async () => {
    const { submittedBy } = await submitted();
    const refused = database.refusal((session) =>
      session.update(placementSubmission).set({
        decision: "ignored" as "approved",
        decidedBy: submittedBy,
        decidedAt: new Date(),
      }),
    );
    await expect(refused).resolves.toBe("placement_submission_decision_known");
  });

  it("refuses changes asked for without saying why", async () => {
    const { submittedBy } = await submitted();
    const refused = database.refusal((session) =>
      session
        .update(placementSubmission)
        .set({ decision: "changes_requested", decidedBy: submittedBy, decidedAt: new Date() }),
    );
    await expect(refused).resolves.toBe("placement_submission_changes_explained");
  });
});

describe("a placement's status", () => {
  it.each(PLACEMENT_STATUSES.filter((status) => status !== "draft"))(
    "can be %s with a submission, and an address once published",
    async (status) => {
      const { submission } = await submitted();
      const out = status === "published" || status === "archived";
      await database.write((session) =>
        session
          .update(placement)
          .set({ status, ...(out && { publishedSubmissionId: submission.id, slug: "a-1" }) }),
      );
    },
  );

  it.each([
    ["no submission", { currentSubmissionId: null }, "placement_submitted_unless_draft"],
    ["a draft that was submitted", { status: "draft" }, "placement_submitted_unless_draft"],
    ["published with no address", { status: "published" }, "placement_published_with_address"],
    ["an address while unpublished", { slug: "a-1" }, "placement_published_with_address"],
    ["a status of its own", { status: "gone" }, "placement_status_known"],
    [
      "an address with nothing published",
      { status: "submitted", slug: "a-1" },
      "placement_published_with_address",
    ],
    [
      "archived with nothing published",
      { status: "archived", slug: "a-1" },
      "placement_published_with_address",
    ],
  ])("refuses %s", async (_, values, constraint) => {
    await submitted();
    const refused = database.refusal(changing(values as Partial<typeof placement.$inferInsert>));
    await expect(refused).resolves.toBe(constraint);
  });

  it.each(["draft", "submitted", "under_review", "changes_requested"] as const)(
    "can be %s while it is a revision of what was published, which keeps its address",
    async (status) => {
      const { submission } = await submitted();
      await database.write((session) =>
        session.update(placement).set({
          status,
          currentSubmissionId: submission.id,
          publishedSubmissionId: submission.id,
          slug: "a-1",
        }),
      );
    },
  );

  it("shares no address with another", async () => {
    const { submittedBy, submission } = await submitted();
    const out = (id: string) => ({
      status: "published" as const,
      currentSubmissionId: id,
      publishedSubmissionId: id,
      slug: "same",
    });
    const refused = database.refusal(async (session) => {
      const other = await addSubmission(session, { submittedBy });
      await changing(out(submission.id))(session).where(eq(placement.id, submission.placementId));
      await changing(out(other.id))(session).where(eq(placement.id, other.placementId));
    });
    await expect(refused).resolves.toBe("placement_slug_unique");
  });

  it.each(["currentSubmissionId", "publishedSubmissionId"] as const)(
    "refuses another placement's submission as its %s",
    async (column) => {
      const { submittedBy, submission } = await submitted();
      const refused = database.refusal(async (session) => {
        const other = await addSubmission(session, { submittedBy });
        await changing({
          status: "published",
          currentSubmissionId: submission.id,
          publishedSubmissionId: submission.id,
          slug: "a-1",
          [column]: other.id,
        })(session).where(eq(placement.id, submission.placementId));
      });
      const name = column === "currentSubmissionId" ? "current" : "published";
      await expect(refused).resolves.toBe(`placement_${name}_submission_id_own`);
    },
  );
});
