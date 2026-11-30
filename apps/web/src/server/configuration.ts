// "server-only" fails the build if browser code imports this.
import "server-only";
import { loadConfigOrExit } from "@travelkind/infra";

// Stops the process on settings that can't be used. Throwing would leave Next.js
// listening and answering every request with an error, and a host only notices a
// process that stops.
export function checkConfiguration(): void {
  loadConfigOrExit(process.env);
}
