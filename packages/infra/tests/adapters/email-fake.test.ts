// The in-memory email sender behaves as the real ones must.
import { describe, expect, it } from "vitest";
import { createFakeEmailSender } from "../../src/adapters/email/fake";
import { BROKEN_EMAIL_SENDERS } from "../contracts/broken/email-sender";
import { describeBroken, describeContract } from "../contracts/contract";
import { EMAIL_CASES } from "../contracts/email-sender";

describeContract("the fake email sender", EMAIL_CASES, async () => {
  const sender = createFakeEmailSender();
  return {
    subject: {
      sender,
      delivered: async () => sender.sent.map((message) => ({ ...message, to: [message.to] })),
    },
  };
});

describeBroken("email sender", EMAIL_CASES, BROKEN_EMAIL_SENDERS);

describe("the fake email sender", () => {
  it("calls itself the fake provider", async () => {
    const message = { to: "a@example.test", subject: "s", text: "t", html: "<p>t</p>" };
    await expect(createFakeEmailSender().send(message)).resolves.toMatchObject({
      provider: "fake",
    });
  });

  it("keeps each message as it was sent", async () => {
    const sender = createFakeEmailSender();
    const message = { to: "a@example.test", subject: "s", text: "t", html: "<p>t</p>" };
    await sender.send(message);
    message.subject = "changed later";
    expect(sender.sent).toEqual([{ ...message, subject: "s" }]);
  });

  it("does not repeat a refused address in its error", async () => {
    const message = { to: "private-person", subject: "s", text: "t", html: "<p>t</p>" };
    const refused = createFakeEmailSender().send(message);
    await expect(refused).rejects.toThrow("must be a single email address");
    await expect(refused).rejects.not.toThrow("private-person");
  });
});
