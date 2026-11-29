// Sets up the job queues of DATABASE_URL: a release step (ADR-09), run after the
// database migrations.
import { setUpJobQueues } from "../src/adapters/jobs/pg-boss/setup";
import { QUEUES } from "../src/jobs/queues";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

await setUpJobQueues(url, QUEUES);
console.log("Job queues are ready.");
