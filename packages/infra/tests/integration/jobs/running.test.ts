// What a run does with a job beyond the contract: expiry, the deadline, the
// order of queues, and what is kept of a failure.
import { setTimeout as wait } from "node:timers/promises";
import type { JobHandlers } from "@travelkind/core";
import { Client } from "pg";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createPgBossJobQueue } from "../../../src/adapters/jobs/pg-boss";
import { withinSeconds } from "../../../src/adapters/jobs/pg-boss/run";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { queueFixtures, sendCode, sendJob, soon, type QueueFixture } from "./fixture";

const fixture = queueFixtures();

// The statements held up by a lock, and whether each is one taking a job.
const waiting = (queue: QueueFixture) =>
  query(
    queue.url,
    `SELECT query ILIKE '%SKIP LOCKED%' AS taking FROM pg_stat_activity
     WHERE datname = current_database() AND wait_event_type = 'Lock'`,
  );

describe("a run of the due jobs", () => {
  it("gives up on a job that runs past its expiry, and tries it again", async () => {
    const queue = await fixture({
      queues: {
        ...CONTRACT_QUEUES,
        "email.send": { ...CONTRACT_QUEUES["email.send"], attempts: 2, expireAfterSeconds: 1 },
      },
    });
    const attempts: boolean[] = [];
    await sendJob(queue, "stuck");
    await queue.jobs.drain(
      {
        "email.send": ({ lastAttempt }) => {
          attempts.push(lastAttempt);
          return new Promise<void>(() => {});
        },
      },
      soon(),
    );
    expect(attempts).toEqual([false, true]);
    const [failed] = (await queue.rows()).filter((row) => row.name === "email.send");
    expect(failed).toMatchObject({
      state: "failed",
      message: "The job ran for longer than 1 seconds",
    });
  });

  it("waits for a job that ends within its expiry", async () => {
    const queue = await fixture({
      queues: {
        ...CONTRACT_QUEUES,
        "email.send": { ...CONTRACT_QUEUES["email.send"], expireAfterSeconds: 3 },
      },
    });
    await sendJob(queue, "slow");
    await queue.jobs.drain({ "email.send": () => wait(1500) }, soon());
    expect(await queue.rows()).toMatchObject([{ state: "completed" }]);
  });

  it("gives back a job it takes as the deadline passes, untried", async () => {
    const queue = await fixture();
    await sendJob(queue, "one");
    const seen: boolean[] = [];
    const handlers: JobHandlers = {
      "email.send": async ({ lastAttempt }) => {
        seen.push(lastAttempt);
      },
    };
    // Connected, with nothing taken.
    await queue.jobs.drain({}, soon());
    // Lets the jobs be read but not taken, until after the deadline.
    const other = new Client({ connectionString: queue.url });
    await other.connect();
    await other.query("BEGIN; LOCK TABLE pgboss.job_common IN EXCLUSIVE MODE");
    const run = queue.jobs.drain(handlers, new Date(Date.now() + 500));
    await wait(1500);
    // The run got as far as taking the job, and is held there.
    expect(await waiting(queue)).toEqual([{ taking: true }]);
    await other.end();
    await run;
    expect(seen).toEqual([]);
    expect(await queue.rows()).toMatchObject([
      { state: "created", retry_count: 0, started: false },
    ]);
    await queue.jobs.drain(handlers, soon());
    expect(seen).toEqual([false]);
  });

  it("gives each job to only one of two queues running at once", async () => {
    const queue = await fixture();
    // With connections of its own, as a second process would have.
    const other = createPgBossJobQueue({
      url: queue.url,
      poolSize: 3,
      queues: CONTRACT_QUEUES,
      reportError: console.error,
    });
    const ids = Array.from({ length: 20 }, (_, at) => `job ${at}`);
    for (const id of ids) await sendJob(queue, id);
    const taken: { by: string; id: string }[] = [];
    const runner = (by: string): JobHandlers => ({
      "email.send": async ({ data }) => {
        taken.push({ by, id: data.notificationId });
        await wait(10);
      },
    });
    try {
      await Promise.all([
        queue.jobs.drain(runner("one"), soon()),
        other.drain(runner("two"), soon()),
      ]);
    } finally {
      await other.close();
    }
    expect(taken.map(({ id }) => id).sort()).toEqual([...ids].sort());
    // Both took some, so the two did run side by side.
    expect(new Set(taken.map(({ by }) => by))).toEqual(new Set(["one", "two"]));
  });

  it("takes from each queue in turn", async () => {
    const queue = await fixture();
    for (const id of ["a", "b", "c"]) await sendJob(queue, id);
    await sendCode(queue);
    const order: string[] = [];
    const note = async ({ data }: { data: { notificationId: string } }) => {
      order.push(data.notificationId);
    };
    await queue.jobs.drain({ "email.send": note, "email.auth": note }, soon());
    expect(order).toEqual(["a", "auth", "b", "c"]);
  });

  it("serves only the queues given a handler", async () => {
    const queue = await fixture();
    await sendCode(queue);
    await queue.jobs.drain({ "email.auth": undefined }, soon());
    expect(await queue.rows()).toMatchObject([{ state: "created", started: false }]);
  });

  it("keeps why a job failed, whatever was thrown", async () => {
    const queue = await fixture();
    await sendJob(queue, "one");
    await sendCode(queue);
    await queue.jobs.drain(
      {
        "email.send": async () => {
          throw new Error("the provider refused it");
        },
        "email.auth": () => Promise.reject("only words"),
      },
      soon(),
    );
    const messages = new Map((await queue.rows()).map((row) => [row.name, row.message]));
    expect(messages.get("email.send")).toBe("the provider refused it");
    expect(messages.get("email.auth")).toBe("only words");
  });

  it("keeps nothing private of why a job failed", async () => {
    const queue = await fixture();
    await sendJob(queue, "one");
    const refuse = () => Promise.reject(new Error("no such user someone@example.test"));
    await queue.jobs.drain({ "email.send": refuse }, soon());
    const kept = await query(queue.url, "SELECT output::text AS output FROM pgboss.job");
    expect(JSON.stringify(kept)).toContain("no such user [email]");
    expect(JSON.stringify(kept)).not.toContain("someone@example.test");
  });

  it("gives a dead letter its own queue's attempts", async () => {
    const queue = await fixture({
      queues: {
        ...CONTRACT_QUEUES,
        "email.send": { ...CONTRACT_QUEUES["email.send"], attempts: 1 },
        "email.failed": {
          ...CONTRACT_QUEUES["email.failed"],
          attempts: 2,
          retryDelaySeconds: 0,
          backoff: false,
        },
      },
    });
    const dead: boolean[] = [];
    await sendJob(queue, "doomed");
    await queue.jobs.drain(
      {
        "email.send": () => Promise.reject(new Error("no")),
        "email.failed": async ({ lastAttempt }) => {
          dead.push(lastAttempt);
          if (!lastAttempt) throw new Error("not yet");
        },
      },
      soon(),
    );
    expect(dead).toEqual([false, true]);
  });

  it("waits the queue's delay before another attempt", async () => {
    const queue = await fixture({
      queues: {
        ...CONTRACT_QUEUES,
        "email.send": { ...CONTRACT_QUEUES["email.send"], retryDelaySeconds: 60 },
      },
    });
    let runs = 0;
    await sendJob(queue, "one");
    const fail = async () => {
      runs += 1;
      throw new Error("no");
    };
    await queue.jobs.drain({ "email.send": fail }, soon());
    expect(runs).toBe(1);
    expect(await queue.rows()).toMatchObject([{ state: "retry" }]);
  });
});

describe("the time a job is given", () => {
  const timers = () =>
    process.getActiveResourcesInfo().filter((resource) => resource === "Timeout").length;

  it.each([
    ["done", () => Promise.resolve()],
    ["failed", () => Promise.reject(new Error("no"))],
  ])("leaves no timer behind once the job has %s", async (_outcome, job) => {
    const before = timers();
    await withinSeconds(3600, job()).catch(() => {});
    expect(timers()).toBe(before);
  });
});
