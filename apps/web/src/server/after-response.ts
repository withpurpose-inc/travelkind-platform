// Work a request leaves for once it has been answered, such as sending what it
// queued (docs/02, ADR-08).
import "server-only";
import { after } from "next/server";
import { report } from "./error-reporting";

export const afterResponse = (work: () => Promise<void>): void => after(() => work().catch(report));
