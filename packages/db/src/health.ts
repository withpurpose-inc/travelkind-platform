// What the health checks ask of the database.
import { sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { openPool, type ReportLoss } from "./pool";
import { createDeliveryWatch } from "./repositories/notification";

type HealthSettings = Readonly<{ url: string; answerWithinMs: number; reportLoss?: ReportLoss }>;

export function createHealthDatabase({ url, answerWithinMs, reportLoss }: HealthSettings) {
  const settings = {
    connectionString: url,
    // One connection of its own: a check neither waits for the app's work nor
    // holds it up.
    max: 1,
    // Every wait is limited, for a server that stops answering must not hold a
    // check. A connection that ran out of time is thrown away.
    connectionTimeoutMillis: answerWithinMs,
    query_timeout: answerWithinMs,
  };
  const { pool } = openPool(settings, reportLoss);
  const database = drizzle(pool);
  return {
    // Rejects unless the database answers in time.
    async ping(): Promise<void> {
      await database.execute(sql`SELECT 1`);
    },
    deliveries: createDeliveryWatch(database),
    close: () => pool.end(),
  };
}
