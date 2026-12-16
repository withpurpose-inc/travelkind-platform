// Workers that run until stopped, and closing the queue.
import { setTimeout as wait } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { query } from "../../../../../tools/test-database";
import { QUEUES } from "../../../src/jobs/queues";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { queueFixtures, sendCode, sendJob, soon, type QueueFixture } from "./fixture";

const fixture = queueFixtures();

const PATIENCE = { timeout: 5000 };

// pg-boss names its connections after itself.
const connections = async (queue: QueueFixture) => {
  const [row] = await query<{ open: number }>(
    queue.url,
    `SELECT count(*)::int AS open FROM pg_stat_activity
     WHERE datname = current_database() AND application_name LIKE 'pgboss%'`,
  );
  return row.open;
};

// A handler held until released, and what happened to it.
function held() {
  const steps: string[] = [];
  let release = () => {};
  const gate = new Promise<void>((resolve) => (release = resolve));
  const handler = async () => {
    steps.push("started");
    await gate;
    steps.push("finished");
  };
  return { steps, release: () => release(), handler };
}

describe("a worker", () => {
  it("serves each queue given a handler", async () => {
    const queue = await fixture();
    const seen: string[] = [];
    const worker = await queue.jobs.work({
      "email.send": async ({ data }) => {
        seen.push(data.notificationId);
      },
      "fee.due": async ({ data }) => {
        seen.push(data.applicationId);
      },
    });
    await sendJob(queue, "email");
    await queue.transaction.run((context) =>
      queue.jobs.enqueue(context, "fee.due", { applicationId: "fee" }),
    );
    await vi.waitFor(() => expect(seen.sort()).toEqual(["email", "fee"]), PATIENCE);
    await worker.stop();
    await worker.stop();
  });

  it("needs no polling interval", async () => {
    const queue = await fixture({ quickPolling: false });
    const handler = vi.fn(async () => {});
    await queue.jobs.work({ "email.send": handler });
    await sendJob(queue, "one");
    await vi.waitFor(() => expect(handler).toHaveBeenCalledOnce(), PATIENCE);
  });

  it("leaves other workers running when it stops", async () => {
    const queue = await fixture();
    const seen: string[] = [];
    const first = await queue.jobs.work({
      "email.send": async () => {
        seen.push("first");
      },
    });
    const second = await queue.jobs.work({
      "email.send": async () => {
        seen.push("second");
      },
    });
    await first.stop();
    await sendJob(queue, "one");
    await vi.waitFor(() => expect(seen).toEqual(["second"]), PATIENCE);
    await second.stop();
  });
});

// A worker with two messages to send, each held until released.
async function twoMessages(queue: QueueFixture) {
  const { steps, release, handler } = held();
  await queue.jobs.work({ "email.send": handler });
  await sendJob(queue, "first");
  await sendJob(queue, "second");
  return { steps, release };
}

describe("how many jobs a worker handles at once", () => {
  const AT_ONCE = 3;
  const queues = {
    ...CONTRACT_QUEUES,
    "email.auth": { ...CONTRACT_QUEUES["email.auth"], atOnce: AT_ONCE },
  };
  // Longer than a quick worker takes to look again.
  const LOOKED_AGAIN_MS = 1500;

  it("is what the queue is set to, and no more", async () => {
    const queue = await fixture({ queues });
    const { steps, release, handler } = held();
    await queue.jobs.work({ "email.auth": handler });
    for (let sent = 0; sent <= AT_ONCE; sent++) await sendCode(queue);
    const started = Array<string>(AT_ONCE).fill("started");
    await vi.waitFor(() => expect(steps).toEqual(started), PATIENCE);
    await wait(LOOKED_AGAIN_MS);
    expect(steps).toEqual(started);
    release();
    await vi.waitFor(
      () => expect(steps.filter((step) => step === "finished")).toHaveLength(AT_ONCE + 1),
      PATIENCE,
    );
  });

  it("is one where the queue says nothing", async () => {
    const queue = await fixture({ queues });
    const { steps, release } = await twoMessages(queue);
    await vi.waitFor(() => expect(steps).toEqual(["started"]), PATIENCE);
    await wait(LOOKED_AGAIN_MS);
    expect(steps).toEqual(["started"]);
    release();
  });

  // Admin is told of every submission, and a Host of every decision: taken one at
  // a time, a busy hour leaves them waiting minutes.
  it("is more than one for the app's own messages", async () => {
    const { atOnce } = QUEUES["email.send"];
    const queue = await fixture({
      queues: { ...CONTRACT_QUEUES, "email.send": { ...CONTRACT_QUEUES["email.send"], atOnce } },
    });
    const { steps, release } = await twoMessages(queue);
    await vi.waitFor(() => expect(steps).toEqual(["started", "started"]), PATIENCE);
    release();
  });

  it("all finish before a worker that is told to stop has stopped", async () => {
    const queue = await fixture({ queues });
    const { steps, release, handler } = held();
    const worker = await queue.jobs.work({ "email.auth": handler });
    for (let sent = 0; sent < AT_ONCE; sent++) await sendCode(queue);
    await vi.waitFor(() => expect(steps).toHaveLength(AT_ONCE), PATIENCE);
    const stopped = worker.stop().then(() => steps.push("stopped"));
    await wait(LOOKED_AGAIN_MS);
    release();
    await stopped;
    expect(steps.at(-1)).toBe("stopped");
    expect(steps.filter((step) => step === "finished")).toHaveLength(AT_ONCE);
    // None of them looks for another job.
    await sendCode(queue);
    await wait(LOOKED_AGAIN_MS);
    expect(steps.filter((step) => step === "started")).toHaveLength(AT_ONCE);
  });
});

describe("a worker that can't look for jobs", () => {
  it("reports an error that says why, each time it is told", async () => {
    const queue = await fixture();
    await queue.jobs.work({ "email.send": async () => {} });
    await query(queue.url, "ALTER TABLE pgboss.job_common RENAME TO job_gone");
    await vi.waitFor(() => expect(queue.errors.length).toBeGreaterThan(1), PATIENCE);
    for (const error of queue.errors) {
      // What the log and the error report are made from.
      expect(error).toBeInstanceOf(Error);
      expect(error.message).toMatch(/does not exist/);
      expect(error.stack).toContain(error.message);
      // The traceback to the failed query, not one to where it was passed on.
      expect(error.stack).toContain("pg-pool");
    }
  });
});

describe("the queue's connections", () => {
  it("are no more than it was given", async () => {
    const queue = await fixture({ poolSize: 1 });
    for (const id of ["a", "b", "c"]) await sendJob(queue, id);
    const open: number[] = [];
    const handlers = { "email.send": async () => void open.push(await connections(queue)) };
    await Promise.all([1, 2, 3].map(() => queue.jobs.drain(handlers, soon())));
    expect(open).toEqual([1, 1, 1]);
  });
});

describe("closing the job queue", () => {
  it("lets the job in progress finish, then disconnects", async () => {
    const queue = await fixture();
    const { steps, release, handler } = held();
    await queue.jobs.work({ "email.send": handler });
    await sendJob(queue, "one");
    await vi.waitFor(() => expect(steps).toEqual(["started"]), PATIENCE);
    expect(await connections(queue)).toBeGreaterThan(0);
    const closed = queue.jobs.close().then(() => steps.push("closed"));
    await wait(1500);
    release();
    await closed;
    expect(steps).toEqual(["started", "finished", "closed"]);
    await vi.waitFor(async () => expect(await connections(queue)).toBe(0), PATIENCE);
    expect(await queue.rows()).toMatchObject([{ state: "completed" }]);
  });

  it("lets a run finish the job in progress, and start no more", async () => {
    const queue = await fixture();
    const { steps, release, handler } = held();
    await sendJob(queue, "first");
    await sendJob(queue, "second");
    const run = queue.jobs.drain({ "email.send": handler }, soon());
    const over = run.then(() => steps.push("run over"));
    await vi.waitFor(() => expect(steps).toEqual(["started"]), PATIENCE);
    const closed = queue.jobs.close().then(() => steps.push("closed"));
    await wait(1500);
    release();
    await Promise.all([over, closed]);
    expect(steps).toEqual(["started", "finished", "run over", "closed"]);
    expect(await queue.rows()).toMatchObject([
      { state: "completed" },
      { state: "created", started: false },
    ]);
  });

  it("stops the workers at once, while a run is still going", async () => {
    const queue = await fixture();
    const { steps, release, handler } = held();
    const fee = vi.fn(async () => {});
    await queue.jobs.work({ "fee.due": fee });
    await sendJob(queue, "held");
    // Due while the queue is closing.
    await queue.transaction.run((context) =>
      queue.jobs.enqueue(
        context,
        "fee.due",
        { applicationId: "later" },
        { runAfter: new Date(Date.now() + 1000) },
      ),
    );
    const run = queue.jobs.drain({ "email.send": handler }, soon());
    await vi.waitFor(() => expect(steps).toEqual(["started"]), PATIENCE);
    const closed = queue.jobs.close();
    await wait(2500);
    release();
    await Promise.all([run, closed]);
    expect(fee).not.toHaveBeenCalled();
  });

  it("ends a run that has only just begun, taking nothing", async () => {
    const queue = await fixture();
    await sendJob(queue, "one");
    const handler = vi.fn(async () => {});
    const run = queue.jobs.drain({ "email.send": handler }, soon());
    await queue.jobs.close();
    await expect(run).resolves.toBeUndefined();
    expect(handler).not.toHaveBeenCalled();
    expect(await queue.rows()).toMatchObject([{ state: "created", started: false }]);
  });

  it("refuses everything afterwards, and can be repeated", async () => {
    const queue = await fixture();
    await queue.jobs.close();
    await queue.jobs.close();
    await expect(sendJob(queue, "one")).rejects.toThrow("The job queue is closed");
    await expect(queue.jobs.work({})).rejects.toThrow("The job queue is closed");
    await expect(queue.jobs.drain({}, soon())).rejects.toThrow("The job queue is closed");
    await expect(queue.jobs.maintain()).rejects.toThrow("The job queue is closed");
    expect(await connections(queue)).toBe(0);
  });

  it("disconnects after a start that failed", async () => {
    const queue = await fixture({ setUp: false });
    await expect(sendJob(queue, "early")).rejects.toThrow(/not installed/);
    await queue.jobs.close();
    await vi.waitFor(async () => expect(await connections(queue)).toBe(0), PATIENCE);
  });

  it("reports a lost connection and carries on", async () => {
    const queue = await fixture();
    await queue.jobs.drain({ "email.send": async () => {} }, soon());
    await query(
      queue.url,
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity
       WHERE datname = current_database() AND application_name LIKE 'pgboss%'`,
    );
    await vi.waitFor(() => expect(queue.errors.length).toBeGreaterThan(0), PATIENCE);
    expect(queue.errors[0].message).toMatch(/terminat/i);
    // An error told as one is passed on as it is: this is the server's own code.
    expect(queue.errors[0]).toMatchObject({ code: "57P01" });
    const seen: string[] = [];
    await sendJob(queue, "after");
    await queue.jobs.drain(
      {
        "email.send": async ({ data }) => {
          seen.push(data.notificationId);
        },
      },
      soon(),
    );
    expect(seen).toEqual(["after"]);
  });
});
