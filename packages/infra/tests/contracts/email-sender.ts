// What every adapter of core's EmailSender must do (ADR-06).
import type { EmailMessage, EmailSender } from "@travelkind/core";
import { expect } from "vitest";
import type { ContractCase } from "./contract";

// A message as it reached the provider, with everyone it was addressed to.
export type Delivered = Readonly<Omit<EmailMessage, "to"> & { to: ReadonlyArray<string> }>;

export type EmailSubject = Readonly<{
  sender: EmailSender;
  delivered: () => Promise<ReadonlyArray<Delivered>>;
}>;

const MESSAGE: EmailMessage = {
  to: "volunteer@example.test",
  subject: "Ünïcode & <angles>",
  text: "Plain words.\nSecond line: café",
  html: '<p>Words with <a href="https://example.test/?a=1&amp;b=2">a link</a>: café</p>',
};

const NOT_ONE_ADDRESS = [
  "",
  "volunteer",
  "volunteer@example.test, other@example.test",
  "volunteer@example.test\r\nBcc: other@example.test",
  "Volunteer <volunteer@example.test>",
];

export const EMAIL_CASES: ReadonlyArray<ContractCase<EmailSubject>> = [
  {
    name: "delivers the message to its one recipient, unchanged",
    async run({ sender, delivered }) {
      await sender.send(MESSAGE);
      expect(await delivered()).toEqual([{ ...MESSAGE, to: [MESSAGE.to] }]);
    },
  },
  {
    name: "answers with its provider and a new ID for each message",
    async run({ sender }) {
      const first = await sender.send(MESSAGE);
      const second = await sender.send(MESSAGE);
      expect(first.provider).toMatch(/\S/);
      expect(second.provider).toBe(first.provider);
      expect(first.messageId).toMatch(/\S/);
      expect(second.messageId).not.toBe(first.messageId);
    },
  },
  {
    name: "refuses a recipient that is not one address, and sends nothing",
    async run({ sender, delivered }) {
      for (const to of NOT_ONE_ADDRESS) {
        await expect(sender.send({ ...MESSAGE, to })).rejects.toThrow();
      }
      expect(await delivered()).toEqual([]);
    },
  },
  {
    name: "keeps a line break in the subject from adding a recipient",
    async run({ sender, delivered }) {
      const subject = "Hello\r\nBcc: other@example.test";
      await sender.send({ ...MESSAGE, subject });
      expect((await delivered()).map(({ to }) => to)).toEqual([[MESSAGE.to]]);
    },
  },
];
