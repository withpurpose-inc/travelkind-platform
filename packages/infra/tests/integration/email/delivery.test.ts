// A notification saved with a change reaches the mail catcher, through the
// database, the job queue and the mail adapter (docs/07, M0).
import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import {
  queueNotification,
  type EmailSender,
  type NotificationDraft,
  type Role,
} from "@travelkind/core";
import { createDatabase, createNotificationRepository, type Database } from "@travelkind/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTestDatabase, query, type TestDatabase } from "../../../../../tools/test-database";
import { sendOnlyTo } from "../../../src/adapters/email/allow-list";
import { createSmtpEmailSender } from "../../../src/adapters/email/smtp";
import { createPgBossJobQueue } from "../../../src/adapters/jobs/pg-boss";
import { setUpJobQueues } from "../../../src/adapters/jobs/pg-boss/setup";
import type { ManagedJobQueue } from "../../../src/jobs/managed-queue";
import { notificationHandlers } from "../../../src/jobs/notification-handlers";
import { placeholderMessage } from "../../../src/jobs/placeholder-message";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { CATCHER, mailbox } from "./mail-catcher";

const migrate = path.resolve(import.meta.dirname, "../../../../db/bin/migrate.mjs");
const notifications = createNotificationRepository();

const DRAFT: NotificationDraft<Role> = {
  eventType: "test.sent",
  recipientEmail: "volunteer@example.test",
  role: "volunteer",
  templateKey: "test.sent",
  data: {},
  purpose: "information",
};

let server: TestDatabase;
let database: Database;
let jobs: ManagedJobQueue;
let box: ReturnType<typeof mailbox>;

beforeEach(async () => {
  server = await createTestDatabase();
  await promisify(execFile)(process.execPath, [migrate], {
    env: { ...process.env, DATABASE_URL: server.url },
  });
  // email.send is tried three times without a wait, then email.failed once.
  await setUpJobQueues(server.url, CONTRACT_QUEUES);
  database = createDatabase({ url: server.url, poolSize: 3 });
  jobs = createPgBossJobQueue({ url: server.url, poolSize: 3, reportError: console.error });
  box = mailbox();
});

afterEach(async () => {
  await box.empty();
  await jobs.close();
  await database.close();
  await server.drop();
});

const queue = (draft = DRAFT) =>
  database.transaction.run((context) => queueNotification({ notifications, jobs }, context, draft));

// Runs the email jobs that are due, sending through `sender`.
async function run(sender: EmailSender = box.sender) {
  const report = vi.fn<(error: Error) => void>();
  const handlers = notificationHandlers({
    transaction: database.transaction,
    notifications,
    sender,
    render: placeholderMessage,
    report,
  });
  await jobs.drain(handlers, new Date(Date.now() + 10_000));
  return report;
}

const saved = () =>
  query<{ status: string; error: string | null; message: string | null; sent: boolean }>(
    server.url,
    `SELECT status, error, provider_message_id AS message, sent_at IS NOT NULL AS sent
     FROM notification`,
  );

// Nothing listens on port 1.
const unreachable = () =>
  createSmtpEmailSender({ ...CATCHER, host: "127.0.0.1", port: 1, from: box.from });

describe("a notification saved with a change", () => {
  it("reaches the mail catcher, and is noted as sent", async () => {
    await queue();
    expect(await box.delivered()).toEqual([]);
    const report = await run();
    const [caught, ...others] = await box.caught();
    expect(others).toEqual([]);
    expect(caught.To?.map(({ Address }) => Address)).toEqual([DRAFT.recipientEmail]);
    expect(caught.Subject).toContain('"test.sent"');
    expect(await saved()).toEqual([
      { status: "sent", error: null, message: `<${caught.MessageID}>`, sent: true },
    ]);
    expect(report).not.toHaveBeenCalled();
  });

  it("is neither saved nor sent when the change is undone", async () => {
    const undone = database.transaction.run(async (context) => {
      await queueNotification({ notifications, jobs }, context, DRAFT);
      throw new Error("undo");
    });
    await expect(undone).rejects.toThrow("undo");
    await run();
    expect(await saved()).toEqual([]);
    expect(await box.delivered()).toEqual([]);
  });

  it("is sent once when queued twice under one key", async () => {
    const once = { ...DRAFT, dedupeKey: "test:1" };
    await queue(once);
    await queue(once);
    await run();
    expect(await box.delivered()).toHaveLength(1);
  });

  it("is sent once when its job runs again", async () => {
    await queue();
    await run();
    const [{ id }] = await query<{ id: string }>(server.url, "SELECT id FROM notification");
    await database.transaction.run((context) =>
      jobs.enqueue(context, "email.send", { notificationId: id }),
    );
    await run();
    expect(await box.delivered()).toHaveLength(1);
  });
});

describe("a notification that can't be sent at first", () => {
  it("is tried again, and delivered once", async () => {
    await queue();
    let attempts = 0;
    const recovering: EmailSender = {
      send: (message) => {
        attempts += 1;
        return (attempts === 1 ? unreachable() : box.sender).send(message);
      },
    };
    const report = await run(recovering);
    expect(attempts).toBe(2);
    expect(await box.delivered()).toHaveLength(1);
    expect(await saved()).toMatchObject([{ status: "sent", error: null }]);
    expect(report).not.toHaveBeenCalled();
  });

  it("is marked failed and reported once its attempts run out", async () => {
    await queue();
    const sender = unreachable();
    const send = vi.spyOn(sender, "send");
    const report = await run(sender);
    expect(send).toHaveBeenCalledTimes(3);
    expect(await saved()).toEqual([
      {
        status: "failed",
        error: expect.stringContaining("ECONNREFUSED"),
        message: null,
        sent: false,
      },
    ]);
    expect(report).toHaveBeenCalledOnce();
    expect(await box.delivered()).toEqual([]);
  });
});

describe("a recipient who may not be emailed", () => {
  it("is noted as suppressed after one attempt, and nothing is sent", async () => {
    await queue();
    const sender = sendOnlyTo(box.sender, ["@team.example.test"]);
    const send = vi.spyOn(sender, "send");
    const report = await run(sender);
    expect(send).toHaveBeenCalledOnce();
    expect(await saved()).toMatchObject([{ status: "suppressed", sent: false }]);
    expect(await box.delivered()).toEqual([]);
    expect(report).not.toHaveBeenCalled();
  });
});
