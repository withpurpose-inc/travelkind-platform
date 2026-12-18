// Sending a queued message once, and what is noted of each outcome (docs/05).
import { describe, expect, it, vi } from "vitest";
import {
  RecipientNotAllowedError,
  sendNotification,
  type EmailMessage,
  type EmailSender,
} from "../../src";
import { inMemory } from "./memory";

const render = async () => ({ subject: "s", text: "t", html: "<p>t</p>" });
const accept = async () => ({ provider: "test", messageId: "m1" });

function setUp(send: EmailSender["send"] = accept) {
  const memory = inMemory();
  const sender = { send: vi.fn(send) };
  const sending = { ...memory, sender, render };
  return { ...memory, sender, sending };
}

describe("sending a queued message", () => {
  it("sends it to its recipient and notes it as sent", async () => {
    const { put, saved, sender, sending } = setUp();
    put("one", { recipientEmail: "someone@example.test" });
    await sendNotification(sending, "one");
    expect(sender.send.mock.calls).toEqual([
      [{ to: "someone@example.test", subject: "s", text: "t", html: "<p>t</p>" }],
    ]);
    expect(saved.get("one")?.delivery).toEqual({
      status: "sent",
      provider: "test",
      messageId: "m1",
    });
  });

  it("renders the saved message, addressed to its recipient whatever the words say", async () => {
    const { put, sender, sending } = setUp();
    put("one", { templateKey: "welcome", data: { name: "Ada" } });
    const rendered = vi.fn(async (): Promise<EmailMessage> => ({
      to: "other@example.test",
      subject: "s",
      text: "t",
      html: "h",
    }));
    await sendNotification({ ...sending, render: rendered }, "one");
    expect(rendered).toHaveBeenCalledWith(
      expect.objectContaining({ templateKey: "welcome", data: { name: "Ada" } }),
    );
    expect(sender.send.mock.calls[0][0].to).toBe("volunteer@example.test");
  });

  it("holds no transaction while the provider answers", async () => {
    const memory = inMemory();
    memory.put("one");
    const held: boolean[] = [];
    const sender = {
      send: async () => {
        held.push(memory.isOpen());
        return accept();
      },
    };
    await sendNotification({ ...memory, sender, render }, "one");
    expect(held).toEqual([false]);
  });

  it.each(["sent", "failed", "suppressed"] as const)("leaves a %s one alone", async (status) => {
    const { put, saved, sender, sending } = setUp();
    put("one", { status });
    await sendNotification(sending, "one");
    expect(sender.send).not.toHaveBeenCalled();
    expect(saved.get("one")?.version).toBe(1);
  });

  it("does nothing for a message that is not there", async () => {
    const { sender, sending } = setUp();
    await expect(sendNotification(sending, "gone")).resolves.toBeUndefined();
    expect(sender.send).not.toHaveBeenCalled();
  });

  it.each([
    ["an error", new Error("the server refused"), "the server refused"],
    ["anything else", "no answer", "no answer"],
    [
      "every address of the host refused",
      new AggregateError([
        new Error("connect ECONNREFUSED ::1:1025"),
        new Error("connect ECONNREFUSED 127.0.0.1:1025"),
      ]),
      "connect ECONNREFUSED ::1:1025; connect ECONNREFUSED 127.0.0.1:1025",
    ],
    [
      "an error that says nothing but what kind it is",
      Object.assign(new Error(""), { code: "ETIMEDOUT" }),
      "ETIMEDOUT",
    ],
    ["an error that says nothing at all", new TypeError(""), "TypeError"],
    [
      "an aggregate whose own words are not empty",
      Object.assign(new AggregateError([new Error("inner")]), { message: "outer" }),
      "outer",
    ],
    [
      "an aggregate of an aggregate",
      new AggregateError([new AggregateError([new Error("deep one"), new Error("deep two")])]),
      "deep one; deep two",
    ],
    [
      "a refusal naming who the message was for, which is not noted",
      new Error("550 <someone@example.test>: no such user"),
      "550 <[email]>: no such user",
    ],
    [
      "an aggregate of refusals naming who it was for",
      new AggregateError([new Error("550 <someone@example.test>: no such user")]),
      "550 <[email]>: no such user",
    ],
  ])("keeps it queued and fails, noting why, when sending throws %s", async (_, thrown, why) => {
    const { put, saved, sending } = setUp(() => Promise.reject(thrown));
    put("one");
    await expect(sendNotification(sending, "one")).rejects.toBe(thrown);
    expect(saved.get("one")?.delivery).toEqual({ status: "queued", error: why });
  });

  it("fails without noting anything sent when the words can't be made", async () => {
    const { put, saved, sender, sending } = setUp();
    put("one");
    const broken = () => Promise.reject(new Error("no such template"));
    await expect(sendNotification({ ...sending, render: broken }, "one")).rejects.toThrow(
      "no such template",
    );
    expect(sender.send).not.toHaveBeenCalled();
    expect(saved.get("one")?.status).toBe("queued");
  });

  it("notes a recipient who may not be emailed as suppressed, and does not retry", async () => {
    const { put, saved, sending } = setUp(() => Promise.reject(new RecipientNotAllowedError()));
    put("one");
    await expect(sendNotification(sending, "one")).resolves.toBeUndefined();
    expect(saved.get("one")?.delivery).toEqual({ status: "suppressed" });
  });
});

describe("a message that changed while the provider answered", () => {
  // Another run changes the message while this one is sending.
  function overtaken(by: "queued" | "failed" | "sent", send: EmailSender["send"] = accept) {
    const memory = inMemory();
    memory.put("one");
    const sender = {
      send: async (message: EmailMessage) => {
        memory.put("one", { status: by, version: 2 });
        return send(message);
      },
    };
    return { ...memory, sending: { ...memory, sender, render } };
  }

  it.each(["queued", "failed"] as const)("is noted as sent over %s", async (status) => {
    const { saved, sending } = overtaken(status);
    await sendNotification(sending, "one");
    expect(saved.get("one")).toMatchObject({ status: "sent", version: 3 });
  });

  it("is left as it is when already noted as sent", async () => {
    const { saved, sending } = overtaken("sent");
    await sendNotification(sending, "one");
    expect(saved.get("one")).toMatchObject({ status: "sent", version: 2 });
  });

  it.each(["failed", "sent"] as const)("keeps %s when this attempt fails", async (status) => {
    const { saved, sending } = overtaken(status, () => Promise.reject(new Error("no")));
    await expect(sendNotification(sending, "one")).rejects.toThrow("no");
    expect(saved.get("one")).toMatchObject({ status, version: 2 });
  });

  it("keeps sent when this attempt finds the recipient not allowed", async () => {
    const refuse = () => Promise.reject(new RecipientNotAllowedError());
    const { saved, sending } = overtaken("sent", refuse);
    await sendNotification(sending, "one");
    expect(saved.get("one")).toMatchObject({ status: "sent", version: 2 });
  });
});
