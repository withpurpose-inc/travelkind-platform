// The rate limit's counts, in PostgreSQL so that every instance shares them.
import type { RateLimitCleanup, RateLimiter, Transaction } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { rateLimit } from "../schema/rate-limit";
import { sessionOf } from "../transaction";

// A key can name an email address or a client's address, which the table has no
// need to hold: it keeps the key's hash.
export const rateLimitKey = (key: string) => createHash("sha256").update(key).digest("hex");

export const createRateLimiter = (transaction: Transaction): RateLimiter => ({
  admit(key, { max, windowSeconds }) {
    // The database's clock decides, so that instances need not agree on theirs.
    const over = sql`${rateLimit.windowStartedAt} <= now() - make_interval(secs => ${windowSeconds})`;
    // A transaction of its own: an attempt counts whatever becomes of it.
    return transaction.run(async (context) => {
      // One statement, so that attempts made at once are each counted.
      const [counted] = await sessionOf(context)
        .insert(rateLimit)
        .values({ key: rateLimitKey(key), windowStartedAt: sql`now()`, attempts: 1 })
        .onConflictDoUpdate({
          target: rateLimit.key,
          set: {
            attempts: sql`case when ${over} then 1 else ${rateLimit.attempts} + 1 end`,
            windowStartedAt: sql`case when ${over} then now() else ${rateLimit.windowStartedAt} end`,
          },
        })
        .returning({ attempts: rateLimit.attempts });
      return counted.attempts <= max;
    });
  },
});

export const createRateLimitCleanup = (transaction: Transaction): RateLimitCleanup => ({
  removeOlderThan(seconds) {
    return transaction.run(async (context) => {
      // The database's clock decides, as it does when a window is counted.
      const removed = await sessionOf(context)
        .delete(rateLimit)
        .where(sql`${rateLimit.windowStartedAt} <= now() - make_interval(secs => ${seconds})`)
        .returning({ key: rateLimit.key });
      return removed.length;
    });
  },
});
