// A notification saved with a change reaches the mail catcher, through the
// database, the job queue and the mail adapter (docs/07, M0).
import {
  emailBlockKeys,
  queueNotification,
  RecipientNotAllowedError,
  type EmailSender,
  type NotificationDraft,
  type Role,
} from "@travelkind/core";
import {
  createContentRepository,
  createDatabase,
  createNotificationRepository,
  type Database,
} from "@travelkind/db";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createTestDatabase,
  migrate,
  query,
  type TestDatabase,
} from "../../../../../tools/test-database";
import { createSmtpEmailSender } from "../../../src/adapters/email/smtp";
import { createPgBossJobQueue } from "../../../src/adapters/jobs/pg-boss";
import { setUpJobQueues } from "../../../src/adapters/jobs/pg-boss/setup";
import type { ManagedJobQueue } from "../../../src/jobs/managed-queue";
import { notificationHandlers } from "../../../src/jobs/notification-handlers";
import { createMessageRenderer } from "../../../src/messages/render";
import { CONTRACT_QUEUES } from "../../contracts/job-queue";
import { CATCHER, mailbox } from "./mail-catcher";

const notifications = createNotificationRepository();
const content = createContentRepository();

const KEYS = emailBlockKeys("test.sent");
const WORDS = { [KEYS.subject]: "[Subject of the test]", [KEYS.body]: "[Body of the test]" };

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
  await migrate(server.url);
  // email.send is tried three times without a wait, then email.failed once.
  await setUpJobQueues(server.url, CONTRACT_QUEUES);
  database = createDatabase({ url: server.url, poolSize: 3 });
  await database.transaction.run(async (context) => {
    for (const [key, body] of Object.entries(WORDS)) {
      await content.addDefault(context, { key, body });
    }
  });
  jobs = createPgBossJobQueue({
    url: server.url,
    poolSize: 3,
    queues: CONTRACT_QUEUES,
    reportError: console.error,
  });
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
    render: createMessageRenderer({ transaction: database.transaction, content }),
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
    expect(caught.Subject).toBe("[Subject of the test]");
    expect(caught.Text).toContain("[Body of the test]");
    expect(caught.HTML).toMatch(/<p [^>]*>\[Body of the test\]<\/p>/);
    expect(await saved()).toEqual([
      { status: "sent", error: null, message: `<${caught.MessageID}>`, sent: true },
    ]);
    expect(report).not.toHaveBeenCalled();
  });

  it("goes out with the wording as it stands when it is sent", async () => {
    await queue();
    await query(
      server.url,
      `UPDATE content_block SET body = '[Edited since it was queued]'
       WHERE key = '${KEYS.body}'`,
    );
    await run();
    const [caught] = await box.caught();
    expect(caught.Text).toContain("[Edited since it was queued]");
    expect(caught.Text).not.toContain("[Body of the test]");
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

describe("a message with no wording", () => {
  it("is tried, then marked failed and reported, with the reason kept", async () => {
    await queue({ ...DRAFT, templateKey: "test.unwritten" });
    const report = await run();
    expect(await saved()).toEqual([
      {
        status: "failed",
        error: 'There is no wording for the message "test.unwritten"',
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
    // An adapter whose provider will not send to the address.
    const send = vi.fn<EmailSender["send"]>().mockRejectedValue(new RecipientNotAllowedError());
    const sender: EmailSender = { send };
    const report = await run(sender);
    expect(send).toHaveBeenCalledOnce();
    expect(await saved()).toMatchObject([{ status: "suppressed", sent: false }]);
    expect(await box.delivered()).toEqual([]);
    expect(report).not.toHaveBeenCalled();
  });
});
