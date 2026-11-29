// Start-up file for `worker` job mode (docs/02-architecture.md, ADR-08).
import { loadConfig } from "@travelkind/infra";

loadConfig(process.env);
console.error("The job worker is not built yet.");
process.exitCode = 1;
