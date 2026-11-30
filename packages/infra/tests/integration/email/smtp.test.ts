// The SMTP sender against the mail catcher, and against servers that refuse.
import { afterEach, describe, expect, it } from "vitest";
import { createSmtpEmailSender, type SmtpSettings } from "../../../src/adapters/email/smtp";
import { describeContract } from "../../contracts/contract";
import { EMAIL_CASES } from "../../contracts/email-sender";
import { CATCHER, mailbox } from "./mail-catcher";
import { scriptedServer, type Script } from "../../../../../tools/scripted-mail-server";

describeContract("the SMTP email sender", EMAIL_CASES, async () => {
  const box = mailbox();
  return { subject: box, close: box.empty };
});

const MESSAGE = { to: "volunteer@example.test", subject: "s", text: "t", html: "<p>t</p>" };

const open: Array<() => Promise<void>> = [];
afterEach(async () => {
  for (const close of open.splice(0)) await close();
});

// A sender to a server that follows the script.
async function against(script: Script = {}, settings: Partial<SmtpSettings> = {}) {
  const server = await scriptedServer(script);
  open.push(server.close);
  const sender = createSmtpEmailSender({
    from: "no-reply@example.test",
    host: server.host,
    port: server.port,
    requireTls: false,
    silenceLimitMs: 500,
    ...settings,
  });
  return { sender, commands: server.commands };
}

describe("a message the catcher takes", () => {
  it("is answered with the ID it was sent with", async () => {
    const box = mailbox();
    open.push(box.empty);
    const receipt = await box.sender.send(MESSAGE);
    expect(receipt.provider).toBe("smtp");
    const [caught] = await box.caught();
    expect(receipt.messageId).toBe(`<${caught.MessageID}>`);
  });

  it("is not sent where encryption is required and the server offers none", async () => {
    const box = mailbox();
    open.push(box.empty);
    const sender = createSmtpEmailSender({ ...CATCHER, from: box.from, requireTls: true });
    await expect(sender.send(MESSAGE)).rejects.toThrow(/STARTTLS/i);
    expect(await box.delivered()).toEqual([]);
  });
});

describe("signing in", () => {
  it("uses the credentials it is given", async () => {
    const credentials = { user: "mailer", password: "smtp-pass" };
    const { sender, commands } = await against({}, { credentials });
    await sender.send(MESSAGE);
    const plain = Buffer.from("\0mailer\0smtp-pass").toString("base64");
    expect(commands).toContain(`AUTH PLAIN ${plain}`);
  });

  it("is left out where there are none", async () => {
    const { sender, commands } = await against();
    await sender.send(MESSAGE);
    expect(commands.filter((line) => line.startsWith("AUTH"))).toEqual([]);
  });

  it("fails the send when refused, before naming a recipient", async () => {
    const credentials = { user: "mailer", password: "wrong" };
    const { sender, commands } = await against({ auth: "535 no" }, { credentials });
    await expect(sender.send(MESSAGE)).rejects.toThrow(/535/);
    expect(commands.filter((line) => line.startsWith("RCPT"))).toEqual([]);
  });
});

describe("a message that is not accepted", () => {
  it.each([
    ["the recipient is refused", { recipient: "550 no such person" }, /550/],
    ["the message is refused", { message: "554 not wanted" }, /554/],
    ["the server turns it away", { greeting: "554 go away" }, /554/],
    ["the server is busy", { recipient: "451 try later" }, /451/],
  ])("fails the send when %s", async (_, script, reason) => {
    const { sender } = await against(script);
    await expect(sender.send(MESSAGE)).rejects.toThrow(reason);
  });

  it.each([
    ["greets nobody", { greeting: null }],
    ["never confirms the message", { message: null }],
  ])("gives up on a server that %s", async (_, script) => {
    const { sender } = await against(script);
    await expect(sender.send(MESSAGE)).rejects.toThrow(/timeout|never received/i);
  });

  it.each([
    ["nothing is listening", "127.0.0.1", /ECONNREFUSED/],
    // An address set aside for documentation: nothing answers there.
    ["the connection is never answered", "192.0.2.1", /timeout|ENETUNREACH|EHOSTUNREACH/i],
  ])("fails the send when %s", async (_, host, reason) => {
    const { sender } = await against({}, { host, port: 1 });
    await expect(sender.send(MESSAGE)).rejects.toThrow(reason);
  });

  it("asks nothing of the server for a recipient that is not one address", async () => {
    const { sender, commands } = await against();
    await expect(sender.send({ ...MESSAGE, to: "a@x.test, b@x.test" })).rejects.toThrow();
    expect(commands).toEqual([]);
  });
});
