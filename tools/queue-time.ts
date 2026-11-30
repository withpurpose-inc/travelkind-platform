// Time passing for the job queue's tables, for tests that can't wait it out.
import { query } from "./test-database";

// As if that long, such as "2 days", had passed: every time the jobs hold is
// moved back, and the next maintenance goes over every queue again.
export const passTime = (url: string, interval: string) =>
  query(
    url,
    `UPDATE pgboss.job SET
       created_on = created_on - interval '${interval}',
       start_after = start_after - interval '${interval}',
       keep_until = keep_until - interval '${interval}',
       started_on = started_on - interval '${interval}',
       completed_on = completed_on - interval '${interval}';
     UPDATE pgboss.queue SET maintain_on = NULL, monitor_on = NULL, monitor_claim_on = NULL`,
  );
