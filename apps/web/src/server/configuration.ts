// "server-only" fails the build if browser code imports this.
import "server-only";
import { loadConfig } from "@travelkind/infra";

export function checkConfiguration(): void {
  try {
    loadConfig(process.env);
  } catch (error) {
    // Throwing would leave Next.js listening and answering every request with
    // an error. A host only notices a process that stops.
    console.error(String(error));
    process.exit(1);
  }
}
