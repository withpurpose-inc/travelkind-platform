// Invitations to be an Admin in PostgreSQL (docs/02, ADR-03).
import { normaliseEmail, type AdminInvitation, type InvitationRepository } from "@travelkind/core";
import { and, desc, eq } from "drizzle-orm";
import { adminInvitation } from "../schema/invitation";
import { sessionOf } from "../transaction";

const toInvitation = (row: typeof adminInvitation.$inferSelect): AdminInvitation => ({
  id: row.id,
  email: row.email,
  invitedBy: row.invitedBy,
  createdAt: row.createdAt,
  expiresAt: row.expiresAt,
  status: row.status,
  settledAt: row.settledAt ?? undefined,
});

// An ID that can name a row at all: the database refuses text that is no UUID,
// and the ID of a withdrawal comes from a form.
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const createInvitationRepository = (): InvitationRepository => ({
  async add(context, { email, invitedBy, expiresAt }) {
    const [saved] = await sessionOf(context)
      .insert(adminInvitation)
      .values({ email: normaliseEmail(email), invitedBy, expiresAt })
      .onConflictDoNothing()
      .returning();
    return saved && toInvitation(saved);
  },
  async findPending(context, email) {
    const [found] = await sessionOf(context)
      .select()
      .from(adminInvitation)
      .where(
        and(
          eq(adminInvitation.email, normaliseEmail(email)),
          eq(adminInvitation.status, "pending"),
        ),
      );
    return found && toInvitation(found);
  },
  async list(context, limit) {
    const rows = await sessionOf(context)
      .select()
      .from(adminInvitation)
      .orderBy(desc(adminInvitation.createdAt), desc(adminInvitation.id))
      .limit(limit);
    return rows.map(toInvitation);
  },
  async settle(context, id, status, at) {
    if (!ID.test(id)) return false;
    const settled = await sessionOf(context)
      .update(adminInvitation)
      .set({ status, settledAt: at })
      .where(and(eq(adminInvitation.id, id), eq(adminInvitation.status, "pending")))
      .returning({ id: adminInvitation.id });
    return settled.length > 0;
  },
});
