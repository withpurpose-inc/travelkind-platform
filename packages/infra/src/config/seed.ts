// Gives a database made-up records to work with: a developer's, CI's or staging's
// (docs/07, M0).
import { createDatabase, writeFictionalRecords } from "@travelkind/db";
import type { Config } from "./load-config";
import { policyFor } from "./policy";

export async function seedDatabase({ appEnv, database }: Config): Promise<void> {
  if (!policyFor(appEnv).fictionalRecords) {
    throw new Error("A production database is never seeded: the records are made up");
  }
  const opened = createDatabase(database);
  try {
    // All of it or none of it.
    await opened.transaction.run(writeFictionalRecords);
  } finally {
    await opened.close();
  }
}
