// A row can only name a user who exists, and keeps that user from being
// removed, whichever table it is in (docs/03).
import { SYSTEM_ACTOR } from "@travelkind/core";
import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { applicationSupportNote } from "../../../src/schema/application";
import { auditEvent } from "../../../src/schema/audit";
import { contentBlock, contentHistory, contentOverride } from "../../../src/schema/content";
import { authIdentity, user, userRole } from "../../../src/schema/identity";
import { feeSetting } from "../../../src/schema/fee";
import { adminInvitation } from "../../../src/schema/invitation";
import { notification } from "../../../src/schema/notification";
import { organisationMember } from "../../../src/schema/organisation";
import { savedPlacement } from "../../../src/schema/saved-placement";
import type { Session } from "../../../src/transaction";
import { addApplication, addPublishedPlacement } from "./application-rows";
import { FEE } from "./fee-rows";
import { addMedia } from "./media-rows";
import { migratedDatabase } from "./migrated";
import { addAgreement, addOrganisation } from "./organisation-rows";
import { addSubmission } from "./placement-rows";
import { TABLES } from "./tables";

const database = migratedDatabase();
const NOBODY = "00000000-0000-0000-0000-000000000000";

type Naming = (session: Session, userId: string) => Promise<object>;

// One row naming a user, for each reference, by the constraint that guards it.
const REFERENCES: Readonly<Record<string, Naming>> = {
  auth_identity_user_id_user_id_fk: (session, userId) =>
    session.insert(authIdentity).values({ userId, provider: "one", subject: "abc" }),
  user_role_user_id_user_id_fk: (session, userId) =>
    session.insert(userRole).values({ userId, role: "admin" }),
  audit_event_actor_user_id_user_id_fk: (session, actorUserId) =>
    session.insert(auditEvent).values({
      actorUserId,
      actorRole: SYSTEM_ACTOR,
      action: "created",
      entityType: "user",
      entityId: NOBODY,
    }),
  notification_recipient_user_id_user_id_fk: (session, recipientUserId) =>
    session.insert(notification).values({
      recipientUserId,
      eventType: "test.event",
      recipientEmail: "person@example.test",
      role: "volunteer",
      templateKey: "email.test",
      purpose: "information",
    }),
  organisation_member_user_id_user_id_fk: async (session, userId) => {
    const { id: organisationId } = await addOrganisation(session);
    return session
      .insert(organisationMember)
      .values({ organisationId, userId, memberRole: "owner" });
  },
  host_agreement_signed_by_user_id_user_id_fk: (session, signedByUserId) =>
    addAgreement(session, { signedByUserId }),
  placement_submission_submitted_by_user_id_fk: (session, submittedBy) =>
    addSubmission(session, { submittedBy }),
  placement_submission_decided_by_user_id_fk: async (session, decidedBy) => {
    const [submitter] = await session
      .insert(user)
      .values({ email: "submitter@example.test" })
      .returning();
    return addSubmission(session, {
      submittedBy: submitter.id,
      decision: "approved",
      decidedBy,
      decidedAt: new Date("2030-01-01T00:00:00Z"),
    });
  },
  placement_media_uploaded_by_user_id_fk: async (session, uploadedBy) => {
    const { id: organisationId } = await addOrganisation(session);
    return addMedia(session, { kind: "logo", organisationId, uploadedBy });
  },
  application_volunteer_id_user_id_fk: (session, volunteerId) =>
    addApplication(session, { volunteerId }),
  fee_setting_created_by_user_id_fk: (session, createdBy) =>
    session.insert(feeSetting).values({ ...FEE, createdBy }),
  application_support_note_admin_user_id_user_id_fk: async (session, adminUserId) => {
    const [volunteer] = await session
      .insert(user)
      .values({ email: "volunteer@example.test" })
      .returning();
    const { id: applicationId } = await addApplication(session, { volunteerId: volunteer.id });
    return session
      .insert(applicationSupportNote)
      .values({ applicationId, adminUserId, body: "[Note]" });
  },
  saved_placement_user_id_user_id_fk: async (session, userId) => {
    const { placement } = await addPublishedPlacement(session);
    return session.insert(savedPlacement).values({ userId, placementId: placement.id });
  },
  content_block_updated_by_user_id_fk: (session, updatedBy) =>
    session.insert(contentBlock).values({ key: "home.lead", body: "[placeholder]", updatedBy }),
  content_history_changed_by_user_id_fk: (session, changedBy) =>
    session.insert(contentHistory).values({
      subjectType: "content_block",
      subjectId: NOBODY,
      version: 1,
      content: {},
      changedBy,
    }),
  admin_invitation_invited_by_user_id_fk: (session, invitedBy) =>
    session.insert(adminInvitation).values({
      email: "guest@example.test",
      invitedBy,
      expiresAt: new Date("2030-01-01T00:00:00Z"),
    }),
  content_override_updated_by_user_id_fk: (session, updatedBy) =>
    session
      .insert(contentOverride)
      .values({ fieldSetKey: "placement", target: "field", targetKey: "title", updatedBy }),
};

describe("a reference to a user", () => {
  it("is tried here, for every one the tables declare", () => {
    const declared = TABLES.flatMap((table) => table.foreignKeys)
      .filter((key) => getTableName(key.reference().foreignTable) === getTableName(user))
      .map((key) => key.getName());
    expect(Object.keys(REFERENCES).sort()).toEqual(declared.sort());
  });

  it.each(Object.entries(REFERENCES))("needs a user that exists: %s", async (constraint, name) => {
    await expect(database.refusal((session) => name(session, NOBODY))).resolves.toBe(constraint);
  });

  it.each(Object.entries(REFERENCES))(
    "keeps its user from being removed: %s",
    async (constraint, name) => {
      const { id } = await database.addUser();
      await database.write((session) => name(session, id));
      await expect(database.refusal((session) => session.delete(user))).resolves.toBe(constraint);
      expect(await database.readUser(id)).toMatchObject({ id });
    },
  );
});
