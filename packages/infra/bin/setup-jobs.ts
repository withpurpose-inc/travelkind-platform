// Sets up the job queues of DATABASE_URL: a release step (ADR-09), run after the
// database migrations.
import { setUpJobQueues } from "../src/adapters/jobs/pg-boss/setup";
import { releaseDatabaseUrl } from "../src/config/release";
import { QUEUES } from "../src/jobs/queues";

await setUpJobQueues(releaseDatabaseUrl(process.env), QUEUES);
console.log("Job queues are ready.");
