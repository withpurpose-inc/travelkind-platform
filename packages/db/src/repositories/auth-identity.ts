// Which user each of a sign-in provider's records is (docs/03 §1).
import type { AuthIdentityRepository } from "@travelkind/core";
import { and, eq } from "drizzle-orm";
import { authIdentity } from "../schema/identity";
import { sessionOf } from "../transaction";

export const createAuthIdentityRepository = (): AuthIdentityRepository => ({
  async link(context, { userId, provider, subject }) {
    const saved = await sessionOf(context)
      .insert(authIdentity)
      .values({ userId, provider, subject })
      .onConflictDoNothing()
      .returning();
    return saved.length > 0;
  },
  async userIdOf(context, { provider, subject }) {
    const [found] = await sessionOf(context)
      .select({ userId: authIdentity.userId })
      .from(authIdentity)
      .where(and(eq(authIdentity.provider, provider), eq(authIdentity.subject, subject)));
    return found?.userId;
  },
});
