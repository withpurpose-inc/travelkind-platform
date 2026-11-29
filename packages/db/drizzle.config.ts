// How migrations are generated and applied (docs/02-architecture.md, ADR-02).
import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/schema",
  out: "./drizzle",
});
