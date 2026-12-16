// Every table the definitions declare, read from the definitions themselves.
import { is } from "drizzle-orm";
import { getTableConfig, PgTable } from "drizzle-orm/pg-core";
import * as applications from "../../../src/schema/application";
import * as audit from "../../../src/schema/audit";
import * as auth from "../../../src/schema/auth";
import * as content from "../../../src/schema/content";
import * as fees from "../../../src/schema/fee";
import * as identity from "../../../src/schema/identity";
import * as invitations from "../../../src/schema/invitation";
import * as media from "../../../src/schema/media";
import * as notifications from "../../../src/schema/notification";
import * as organisations from "../../../src/schema/organisation";
import * as placementListing from "../../../src/schema/placement-listing";
import * as placements from "../../../src/schema/placement";
import * as rateLimits from "../../../src/schema/rate-limit";
import * as savedPlacements from "../../../src/schema/saved-placement";
import * as taxonomy from "../../../src/schema/taxonomy";

const MODULES = [
  applications,
  audit,
  auth,
  content,
  fees,
  identity,
  invitations,
  media,
  notifications,
  organisations,
  placementListing,
  placements,
  rateLimits,
  savedPlacements,
  taxonomy,
];

export const TABLES = MODULES.flatMap((module) => Object.values(module))
  .filter((value) => is(value, PgTable))
  .map((table) => getTableConfig(table))
  .sort((one, two) => one.name.localeCompare(two.name));
