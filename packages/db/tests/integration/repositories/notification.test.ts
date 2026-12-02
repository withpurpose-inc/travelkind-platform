// The notification log in PostgreSQL.
import {
  StaleWriteError,
  type Delivery,
  type NotificationDraft,
  type Role,
} from "@travelkind/core";
import { eq } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { createNotificationRepository } from "../../../src";
import { notification } from "../../../src/schema/notification";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const repository = createNotificationRepository();

const DRAFT: NotificationDraft<Role> = {
  eventType: "application.submitted",
  recipientEmail: "volunteer@example.test",
  role: "volunteer",
  templateKey: "application.submitted.volunteer",
  data: { reference: "TK-1" },
  purpose: "information",
};

const add = (draft: NotificationDraft<Role> = DRAFT) =>
  database.run((context) => repository.add(context, draft));

const find = (id: string) => database.run((context) => repository.find(context, id));

const rows = () => database.write((session) => session.select().from(notification));

const row = async (id: string) => {
  const [found] = await database.write((session) =>
    session.select().from(notification).where(eq(notification.id, id)),
  );
  return found;
};

async function addOne() {
  const id = await add();
  if (!id) throw new Error("not saved");
  return id;
}

// Reads the notification and notes a result, as one change.
const record = (id: string, delivery: Delivery) =>
  database.run(async (context) => {
    const read = await repository.find(context, id);
    if (!read) throw new Error("not found");
    await repository.record(context, read, delivery);
  });

describe("saving a notification", () => {
  it("keeps every detail, as queued", async () => {
    const user = await database.addUser();
    const draft = { ...DRAFT, recipientUserId: user.id, dedupeKey: "submitted:1" };
    const id = await add(draft);
    expect(id).toBeDefined();
    expect(await rows()).toEqual([
      expect.objectContaining({ ...draft, id, status: "queued", version: 1, sentAt: null }),
    ]);
  });

  it("takes only what a draft holds from an object that holds more", async () => {
    // Allowed by the types, as any object with the draft's fields and others is.
    const more = {
      ...DRAFT,
      id: "00000000-0000-0000-0000-000000000009",
      status: "sent",
      version: 9,
      provider: "someone",
      createdAt: new Date(0),
    };
    const id = await add(more);
    expect(id).not.toBe(more.id);
    const [saved] = await rows();
    expect(saved).toMatchObject({ id, status: "queued", version: 1, provider: null });
    expect(saved.createdAt.getTime()).toBeGreaterThan(0);
  });

  it("saves nothing more for a dedupe key already used, and says so", async () => {
    const draft = { ...DRAFT, dedupeKey: "fee-due:1" };
    await add(draft);
    await expect(add({ ...draft, templateKey: "another" })).resolves.toBeUndefined();
    expect(await rows()).toMatchObject([{ templateKey: DRAFT.templateKey }]);
  });

  it("saves each message that has no dedupe key", async () => {
    const ids = [await add(), await add()];
    expect(new Set(ids).size).toBe(2);
    expect(await rows()).toHaveLength(2);
  });

  it("is undone with the transaction it was saved in", async () => {
    const undone = database.run(async (context) => {
      await repository.add(context, DRAFT);
      throw new Error("undo");
    });
    await expect(undone).rejects.toThrow("undo");
    expect(await rows()).toEqual([]);
  });

  it("refuses a recipient who is not a user", async () => {
    const draft = { ...DRAFT, recipientUserId: "00000000-0000-0000-0000-000000000000" };
    await expect(add(draft)).rejects.toThrow();
    expect(await rows()).toEqual([]);
  });
});

describe("finding a notification", () => {
  it("answers with what sending it needs", async () => {
    const id = await addOne();
    expect(await find(id)).toEqual({
      id,
      version: 1,
      status: "queued",
      recipientEmail: DRAFT.recipientEmail,
      templateKey: DRAFT.templateKey,
      data: DRAFT.data,
    });
  });

  it("answers with nothing for one that is not there", async () => {
    await addOne();
    await expect(find("00000000-0000-0000-0000-000000000000")).resolves.toBeUndefined();
  });
});

describe("recording a result", () => {
  it("notes who took a sent message, and when, and clears the last error", async () => {
    const id = await addOne();
    await record(id, { status: "queued", error: "the server was busy" });
    const before = await row(id);
    await record(id, { status: "sent", provider: "smtp", messageId: "<m@example.test>" });
    const after = await row(id);
    expect(after).toMatchObject({
      status: "sent",
      provider: "smtp",
      providerMessageId: "<m@example.test>",
      error: null,
      version: 3,
    });
    expect(after.sentAt?.getTime()).toBeGreaterThan(before.createdAt.getTime());
  });

  it("notes why an attempt failed, keeping the message queued", async () => {
    const id = await addOne();
    await record(id, { status: "queued", error: "the server was busy" });
    expect(await row(id)).toMatchObject({
      status: "queued",
      error: "the server was busy",
      sentAt: null,
      version: 2,
    });
  });

  it.each(["failed", "suppressed"] as const)("keeps the last error of one %s", async (status) => {
    const id = await addOne();
    await record(id, { status: "queued", error: "the server was busy" });
    await record(id, { status });
    expect(await row(id)).toMatchObject({ status, error: "the server was busy", sentAt: null });
  });

  it("changes no other notification", async () => {
    const [one, two] = [await addOne(), await addOne()];
    await record(one, { status: "failed" });
    expect(await row(two)).toMatchObject({ status: "queued", version: 1 });
  });

  it("is refused when the message changed after it was read", async () => {
    const id = await addOne();
    const read = await find(id);
    await record(id, { status: "sent", provider: "smtp", messageId: "first" });
    const late = database.run(async (context) => {
      if (read) await repository.record(context, read, { status: "failed" });
    });
    await expect(late).rejects.toThrow(StaleWriteError);
    expect(await row(id)).toMatchObject({ status: "sent", version: 2 });
  });
});

describe("the page of the log", () => {
  const page = (limit: number, offset: number) =>
    database.run((context) => repository.listPage(context, { limit, offset }));

  it("is the newest first, and shows what became of each but not whom it was for", async () => {
    const first = await add({ ...DRAFT, eventType: "one" });
    const second = await add({ ...DRAFT, eventType: "two" });
    await database.write((session) =>
      session
        .update(notification)
        .set({ status: "queued", error: "refused: kate@example.test" })
        .where(eq(notification.id, first!)),
    );
    const found = await page(10, 0);
    expect(found.map(({ id }) => id)).toEqual([second, first]);
    expect(found[1]).toMatchObject({
      eventType: "one",
      role: "volunteer",
      purpose: "information",
      status: "queued",
      error: "refused: kate@example.test",
    });
    expect(found[0].error).toBeUndefined();
    expect(JSON.stringify(found)).not.toContain("volunteer@example.test");
    expect(JSON.stringify(found)).not.toContain("TK-1");
  });

  it("is as many as asked for from where asked", async () => {
    for (const eventType of ["a", "b", "c"]) await add({ ...DRAFT, eventType });
    expect((await page(2, 0)).map(({ eventType }) => eventType)).toEqual(["c", "b"]);
    expect((await page(2, 2)).map(({ eventType }) => eventType)).toEqual(["a"]);
    expect(await page(2, 9)).toEqual([]);
  });
});
