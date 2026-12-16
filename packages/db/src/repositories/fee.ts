// The fee settings in PostgreSQL (docs/03 §3). Rows are only ever added.
import type { Currency, FeeQuote, FeeRepository, FeeSetting } from "@travelkind/core";
import { desc, eq, lte } from "drizzle-orm";
import { feeQuote, feeSetting } from "../schema/fee";
import { sessionOf } from "../transaction";

const toSetting = (row: typeof feeSetting.$inferSelect): FeeSetting => ({
  id: row.id,
  amountMinor: row.amountMinor,
  // The table checks it against the currencies core lists.
  currency: row.currency as Currency,
  daysAfterCommitment: row.daysAfterCommitment,
  effectiveFrom: row.effectiveFrom,
  createdBy: row.createdBy,
  createdAt: row.createdAt,
});

const toQuote = (row: typeof feeQuote.$inferSelect): FeeQuote => ({
  id: row.id,
  applicationId: row.applicationId,
  feeSettingId: row.feeSettingId,
  amountMinor: row.amountMinor,
  currency: row.currency as Currency,
  dueAt: row.dueAt,
  createdAt: row.createdAt,
});

// The latest to take effect first; of two that did together, the one added last.
const NEWEST_FIRST = [
  desc(feeSetting.effectiveFrom),
  desc(feeSetting.createdAt),
  desc(feeSetting.id),
] as const;

export const createFeeRepository = (): FeeRepository => ({
  async add(context, draft) {
    const [row] = await sessionOf(context).insert(feeSetting).values(draft).returning();
    return toSetting(row);
  },
  async current(context, at) {
    const [row] = await sessionOf(context)
      .select()
      .from(feeSetting)
      .where(lte(feeSetting.effectiveFrom, at))
      .orderBy(...NEWEST_FIRST)
      .limit(1);
    return row && toSetting(row);
  },
  async list(context) {
    const rows = await sessionOf(context)
      .select()
      .from(feeSetting)
      .orderBy(...NEWEST_FIRST);
    return rows.map(toSetting);
  },
  async addQuote(context, draft) {
    const [row] = await sessionOf(context)
      .insert(feeQuote)
      .values(draft)
      .onConflictDoNothing({ target: feeQuote.applicationId })
      .returning();
    return row && toQuote(row);
  },
  async quoteOf(context, applicationId) {
    const [row] = await sessionOf(context)
      .select()
      .from(feeQuote)
      .where(eq(feeQuote.applicationId, applicationId));
    return row && toQuote(row);
  },
});
