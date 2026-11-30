// Which databases may be given made-up records.
import { describe, expect, it } from "vitest";
import { loadConfig, seedDatabase } from "../../src";
import { ABSENT_DATABASE } from "../../../../tools/failing-database";
import { outsideProduction, PRODUCTION } from "./settings";

describe("seeding a database", () => {
  it("is refused for production before anything is connected to", async () => {
    await expect(seedDatabase(loadConfig(PRODUCTION))).rejects.toThrow(
      "A production database is never seeded",
    );
  });

  it.each(["local", "ci", "staging"])("is tried in %s", async (APP_ENV) => {
    const DATABASE_URL = `${ABSENT_DATABASE}?sslmode=require`;
    const config = loadConfig({ ...outsideProduction(APP_ENV), DATABASE_URL });
    // Nothing listens there, so being refused a connection shows it was tried.
    await expect(seedDatabase(config)).rejects.toMatchObject({ code: "ECONNREFUSED" });
  });
});
