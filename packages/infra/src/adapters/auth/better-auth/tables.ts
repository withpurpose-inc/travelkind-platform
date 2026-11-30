// The library's records, and the app's table for each. A table's name has one
// home, its definition in db: every one starts with auth_ (ADR-03).
import {
  authAccount,
  authSession,
  authTwoFactor,
  authUser,
  authVerification,
} from "@travelkind/db/auth-schema";
import type { BetterAuthOptions } from "better-auth";
import { getAuthTables } from "better-auth/db";
import { getTableName } from "drizzle-orm";

const MODEL_TABLES = {
  user: authUser,
  session: authSession,
  account: authAccount,
  verification: authVerification,
  twoFactor: authTwoFactor,
};

export const tableName = (model: keyof typeof MODEL_TABLES) => getTableName(MODEL_TABLES[model]);

// The library looks a table up by the name it was told for the record.
export const tablesByName = () =>
  Object.fromEntries(Object.values(MODEL_TABLES).map((table) => [getTableName(table), table]));

// What the installed library says its tables must hold, for these settings.
export const libraryTables = (options: BetterAuthOptions) => getAuthTables(options);
