// Every table the definitions declare, read from the definitions themselves.
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import * as audit from "../../../src/schema/audit";
import * as auth from "../../../src/schema/auth";
import * as content from "../../../src/schema/content";
import * as identity from "../../../src/schema/identity";
import * as notifications from "../../../src/schema/notification";
import * as rateLimits from "../../../src/schema/rate-limit";

export const TABLES = [audit, auth, content, identity, notifications, rateLimits]
  .flatMap((module) => Object.values(module))
  .filter((value) => is(value, PgTable))
  .map((table) => getTableConfig(table))
  .sort((one, two) => one.name.localeCompare(two.name));
