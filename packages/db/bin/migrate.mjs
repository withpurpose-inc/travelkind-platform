// Applies the committed migrations to DATABASE_URL: a release step (ADR-09).
// drizzle-kit's own command exits without saying why it failed, so the
// library's migrator is used. It reports the reason, and releases don't need
// the developer tool.
import path from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { asOwner } from "./as-owner.mjs";

await asOwner("travelkind migrations", async (client) => {
  await migrate(drizzle(client), {
    migrationsFolder: path.join(import.meta.dirname, "../drizzle"),
  });
  console.log("Migrations applied.");
});
