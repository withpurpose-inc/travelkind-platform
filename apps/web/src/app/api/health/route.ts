// A host asks this to learn whether the web app is well (docs/02, ADR-09).
import { answerHealth } from "@/server/health";

export const GET = answerHealth;
