// A scheduler calls this to run the due jobs in `trigger` job mode
// (docs/02, ADR-08).
import { answerJobTrigger } from "@/server/jobs";

export const POST = answerJobTrigger;
