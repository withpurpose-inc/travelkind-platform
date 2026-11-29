// Only listed recipients are emailed, whatever adapter sends (ADR-06).
import { RecipientNotAllowedError } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { sendOnlyTo } from "../../src/adapters/email/allow-list";
import { createFakeEmailSender } from "../../src/adapters/email/fake";
import { describeContract } from "../contracts/contract";
import { EMAIL_CASES } from "../contracts/email-sender";

describeContract("an email sender with an allow-list", EMAIL_CASES, async () => {
  const fake = createFakeEmailSender();
  return {
    subject: {
      sender: sendOnlyTo(fake, ["@example.test"]),
      delivered: async () => fake.sent.map((message) => ({ ...message, to: [message.to] })),
    },
  };
});

const send = (allowed: string[], to: string) => {
  const fake = createFakeEmailSender();
  const result = sendOnlyTo(fake, allowed).send({ to, subject: "s", text: "t", html: "h" });
  return { fake, result };
};

describe("the allow-list", () => {
  it.each([
    [["rachael@example.test"], "rachael@example.test"],
    [["Rachael@Example.test"], "rachael@example.TEST"],
    [["@team.example.test"], "anyone@team.example.test"],
    [["@Team.example.test"], "anyone@team.EXAMPLE.test"],
    [["a@example.test", "@team.example.test"], "b@team.example.test"],
  ])("with %j lets %s through, as written", async (allowed, to) => {
    const { fake, result } = send(allowed, to);
    await expect(result).resolves.toMatchObject({ provider: "fake" });
    expect(fake.sent.map((message) => message.to)).toEqual([to]);
  });

  it.each([
    [[], "rachael@example.test"],
    [["rachael@example.test"], "other@example.test"],
    [["rachael@example.test"], "not-rachael@example.test"],
    [["rachael@example.test"], "rachael@example.test.evil.test"],
    [["@example.test"], "someone@sub.example.test"],
    [["@example.test"], "someone@notexample.test"],
    [["@example.test"], "someone@example.test.evil.test"],
  ])("with %j holds %s back", async (allowed, to) => {
    const { fake, result } = send(allowed, to);
    await expect(result).rejects.toBeInstanceOf(RecipientNotAllowedError);
    expect(fake.sent).toEqual([]);
  });

  // Held back would mean suppressed, with no sign that something is wrong.
  it.each(["a@evil.test, b@elsewhere.test", "not an address"])(
    "refuses %j as not one address, rather than as unlisted",
    async (to) => {
      const { fake, result } = send(["@example.test"], to);
      await expect(result).rejects.toThrow("must be a single email address");
      expect(fake.sent).toEqual([]);
    },
  );

  it("does not repeat a held-back address in its error", async () => {
    const { result } = send([], "private@example.test");
    await expect(result).rejects.not.toThrow("private");
  });
});
