// Transactions on PostgreSQL. The job queue adapter also uses this module, to
// write a job inside the same transaction as the change causing it (ADR-08).
import { transactionHandles, type Transaction } from "@travelkind/core";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import type { Pool } from "pg";

export type Session = Parameters<Parameters<NodePgDatabase["transaction"]>[0]>[0];

const handles = transactionHandles<Session>();

// The session behind an open handle.
export const sessionOf = handles.stateOf;

export const createTransaction = (pool: Pool, reportLoss: (error: Error) => void): Transaction => ({
  async run(work) {
    // The connection is taken and given back here. Left to Drizzle, it is never
    // given back when the transaction can't begin.
    const connection = await pool.connect();
    // A connection that drops while held also raises an event, which stops the
    // process if nothing is listening.
    connection.on("error", reportLoss);
    try {
      return await drizzle(connection).transaction((session) =>
        handles.use(session, async (context) => {
          const result = await work(context);
          // After a refused statement PostgreSQL answers COMMIT with a silent
          // rollback. This statement fails instead, so the caller finds out.
          await session.execute(sql`SELECT 1`);
          return result;
        }),
      );
    } finally {
      connection.off("error", reportLoss);
      // The pool throws away a connection that no longer works.
      connection.release();
    }
  },
});
