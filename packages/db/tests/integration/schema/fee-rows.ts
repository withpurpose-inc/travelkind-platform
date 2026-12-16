// Rows for the tests of the tables about the fee.
import { randomUUID } from "node:crypto";
import { feeQuote, feeSetting } from "../../../src/schema/fee";
import { user } from "../../../src/schema/identity";
import type { Session } from "../../../src/transaction";
import { addApplication } from "./application-rows";

export const FEE = {
  amountMinor: 10000,
  currency: "USD",
  daysAfterCommitment: 0,
  effectiveFrom: new Date("2030-01-01T00:00:00Z"),
} as const;

// A setting by an Admin made for it.
export async function addSetting(
  session: Session,
  changes: Partial<typeof feeSetting.$inferInsert> = {},
) {
  const [{ id: createdBy }] = await session
    .insert(user)
    .values({ email: `admin-${randomUUID()}@example.test` })
    .returning();
  const [row] = await session
    .insert(feeSetting)
    .values({ ...FEE, createdBy, ...changes })
    .returning();
  return row;
}

// A quote to a committed application, from a setting made for it.
export async function addQuote(
  session: Session,
  changes: Partial<typeof feeQuote.$inferInsert> = {},
) {
  const [{ id: volunteerId }] = await session
    .insert(user)
    .values({ email: `volunteer-${randomUUID()}@example.test` })
    .returning();
  const applicationId =
    changes.applicationId ??
    (
      await addApplication(session, {
        volunteerId,
        status: "committed",
        submittedAt: new Date(),
        volunteerDecidedAt: new Date(),
      })
    ).id;
  const feeSettingId = changes.feeSettingId ?? (await addSetting(session)).id;
  const [row] = await session
    .insert(feeQuote)
    .values({
      amountMinor: 10000,
      currency: "USD",
      dueAt: new Date("2030-02-01T00:00:00Z"),
      ...changes,
      applicationId,
      feeSettingId,
    })
    .returning();
  return row;
}
