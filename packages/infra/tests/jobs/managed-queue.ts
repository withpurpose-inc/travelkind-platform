// A job queue the tests of the job modes can watch: the fake, with maintenance
// and closing that only note they were asked.
import { vi } from "vitest";
import { createFakeJobQueue } from "../../src/adapters/jobs/fake";
import { createFakeTransaction } from "../../src/adapters/transaction/fake";
import type { ManagedJobQueue } from "../../src/jobs/managed-queue";
import { CONTRACT_QUEUES } from "../contracts/job-queue";

export function watchedQueue() {
  const fake = createFakeJobQueue(CONTRACT_QUEUES);
  const transaction = createFakeTransaction();
  const jobs = {
    ...fake,
    work: vi.fn(fake.work),
    drain: vi.fn(fake.drain),
    maintain: vi.fn<ManagedJobQueue["maintain"]>(async () => {}),
    close: vi.fn<ManagedJobQueue["close"]>(async () => {}),
  };
  const send = (notificationId: string) =>
    transaction.run((context) => jobs.enqueue(context, "email.send", { notificationId }));
  return { jobs, send };
}
