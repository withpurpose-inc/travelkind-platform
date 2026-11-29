// How the connection is encrypted and how long it may take. Port 465 can't be
// served in a test, nor a name lookup held up, so this looks at what the mail
// library is told.
import { createTransport } from "nodemailer";
import { describe, expect, it, vi } from "vitest";
import { createSmtpEmailSender } from "../../../src/adapters/email/smtp";
import { QUEUES } from "../../../src/jobs/queues";

vi.mock("nodemailer", () => ({ createTransport: vi.fn(() => ({})) }));

const told = (port: number) => {
  createSmtpEmailSender({ from: "a@example.test", host: "mail.test", port, requireTls: true });
  return vi.mocked(createTransport).mock.lastCall?.[0];
};

describe("the encryption asked for", () => {
  it("starts with the first byte on port 465", () => {
    expect(told(465)).toMatchObject({ secure: true, requireTLS: true });
  });

  it.each([25, 587, 2525])("is turned on after connecting on port %i", (port) => {
    expect(told(port)).toMatchObject({ secure: false, requireTLS: true });
  });
});

describe("the time allowed", () => {
  const LIMITS = ["dnsTimeout", "connectionTimeout", "greetingTimeout", "socketTimeout"] as const;

  it("limits every step to well under the time the send job is given", () => {
    const settings = told(587);
    const job = QUEUES["email.send"].expireAfterSeconds * 1000;
    for (const limit of LIMITS) {
      expect(settings, limit).toHaveProperty(limit, 20_000);
    }
    // All of them one after another still fit.
    expect(LIMITS.length * 20_000).toBeLessThan(job);
  });
});
