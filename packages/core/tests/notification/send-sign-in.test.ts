// Sending a message that signs someone in, and giving up those whose job is gone.
import { describe, expect, it, vi } from "vitest";
import {
  giveUpAbandoned,
  RecipientNotAllowedError,
  sendSignInMessage,
  type EmailSender,
  type Notification,
} from "../../src";
import { inMemory } from "./memory";

const NOW = new Date("2026-12-01T10:00:00Z");
const LATER = "2026-12-01T10:00:00.001Z";

const accept: EmailSender["send"] = async () => ({ provider: "test", messageId: "m1" });

function setUp(send: EmailSender["send"] = accept) {
  const memory = inMemory();
  memory.put("one", { templateKey: "account.code_requested" });
  const sender = { send: vi.fn(send) };
  const render = vi.fn(async ({ data }: Notification) => ({
    subject: "s",
    text: `code ${data.code}`,
    html: "h",
  }));
  const sending = { ...memory, sender, render };
  const run = (validUntil = LATER) =>
    sendSignInMessage(
      sending,
      { notificationId: "one", secret: { code: "481516" }, validUntil },
      NOW,
    );
  return { ...memory, sender, render, run };
}

describe("sending a message that signs someone in", () => {
  it("renders it with what its job holds, and saves none of that", async () => {
    const { run, sender, saved } = setUp();
    await expect(run()).resolves.toBe(true);
    expect(sender.send.mock.calls[0][0].text).toBe("code 481516");
    expect(saved.get("one")).toMatchObject({ status: "sent", data: {} });
  });

  it.each([NOW.toISOString(), "2026-12-01T09:59:59Z", "not a date"])(
    "leaves it unsent once its time has passed, or can't be told: %s",
    async (validUntil) => {
      const { run, sender, saved } = setUp();
      await expect(run(validUntil)).resolves.toBe(false);
      expect(sender.send).not.toHaveBeenCalled();
      expect(saved.get("one")?.status).toBe("queued");
    },
  );

  it("keeps nothing of a refusal, which may quote the code", async () => {
    const { run, saved } = setUp(async () => {
      throw new Error("550 refused: your code 481516");
    });
    const failure = await run().then(
      () => undefined,
      (error: Error) => error,
    );
    expect(failure?.message).toContain("Its answer is not kept");
    expect(failure?.cause).toBeUndefined();
    expect(JSON.stringify([failure?.message, failure?.stack, saved.get("one")])).not.toContain(
      "481516",
    );
    expect(saved.get("one")?.delivery).toMatchObject({ status: "queued" });
  });

  it("still notes a recipient who may not be emailed as suppressed", async () => {
    const { run, saved } = setUp(async () => {
      throw new RecipientNotAllowedError();
    });
    await expect(run()).resolves.toBe(true);
    expect(saved.get("one")?.status).toBe("suppressed");
  });

  it("says why when its words can't be made", async () => {
    const { run, render } = setUp();
    render.mockRejectedValueOnce(new Error("There is no wording"));
    await expect(run()).rejects.toThrow("There is no wording");
  });
});

describe("sign-in messages whose job is gone", () => {
  const old = { savedSecondsAgo: 700, templateKey: "account.code_requested" };

  it("are marked failed once old enough, and named", async () => {
    const memory = inMemory();
    memory.put("code", old);
    memory.put("invite", { ...old, templateKey: "admin.invited" });
    await expect(giveUpAbandoned(memory, 660)).resolves.toEqual(["code", "invite"]);
    expect([...memory.saved.values()].map(({ status }) => status)).toEqual(["failed", "failed"]);
  });

  it.each([
    ["young", { ...old, savedSecondsAgo: 600 }],
    ["of another kind", { ...old, templateKey: "host.activated" }],
  ])("do not include one that is %s", async (_, change) => {
    const memory = inMemory();
    memory.put("one", change);
    await expect(giveUpAbandoned(memory, 660)).resolves.toEqual([]);
    expect(memory.saved.get("one")?.delivery).toBeUndefined();
  });

  // It was sent between being found and being marked.
  it("do not name one that was settled meanwhile", async () => {
    const memory = inMemory();
    memory.put("one", old);
    const queuedOlderThan = async () => {
      memory.put("one", { ...old, status: "sent" });
      return ["one"];
    };
    const notifications = { ...memory.notifications, queuedOlderThan };
    await expect(giveUpAbandoned({ ...memory, notifications }, 660)).resolves.toEqual([]);
    expect(memory.saved.get("one")?.status).toBe("sent");
  });
});
