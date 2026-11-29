// The email adapter the settings ask for.
import { RecipientNotAllowedError } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createEmailSender } from "../../src/config/email-sender";

const message = { to: "someone@elsewhere.test", subject: "s", text: "t", html: "<p>t</p>" };

// Nothing listens on port 1, so a message that gets as far as the network fails
// to connect.
const SMTP = {
  provider: "smtp",
  from: "no-reply@example.test",
  host: "127.0.0.1",
  port: 1,
  requireTls: false,
} as const;

describe("the configured email sender", () => {
  it("is the fake when asked for", async () => {
    const sent = createEmailSender({ provider: "fake" }).send(message);
    await expect(sent).resolves.toMatchObject({ provider: "fake" });
  });

  it("keeps SMTP to the allowed recipients", async () => {
    const sender = createEmailSender({ ...SMTP, allowedRecipients: ["@example.test"] });
    await expect(sender.send(message)).rejects.toBeInstanceOf(RecipientNotAllowedError);
  });

  it("sends an allowed recipient's message to the server", async () => {
    const sender = createEmailSender({ ...SMTP, allowedRecipients: ["@elsewhere.test"] });
    await expect(sender.send(message)).rejects.toThrow(/ECONNREFUSED/);
  });

  it("sends to anyone where there is no list", async () => {
    await expect(createEmailSender(SMTP).send(message)).rejects.toThrow(/ECONNREFUSED/);
  });
});
