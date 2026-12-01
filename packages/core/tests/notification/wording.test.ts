// The words each email starts with: marked placeholders, for TravelKind to
// replace (docs/05, G03).
import { describe, expect, it } from "vitest";
import { defaultEmailBlocks, emailBlockKeys, NOTIFICATION_RULES } from "../../src";

const blocks = defaultEmailBlocks();

describe("the wording a database starts with", () => {
  it("names the two blocks of a template", () => {
    expect(emailBlockKeys("host.activated")).toEqual({
      subject: "email.host.activated.subject",
      body: "email.host.activated.body",
    });
  });

  it("holds a subject and a body for every event, and nothing else", () => {
    const wanted = Object.keys(NOTIFICATION_RULES).flatMap((event) =>
      Object.values(emailBlockKeys(event)),
    );
    expect(blocks.map(({ key }) => key)).toEqual(wanted);
    expect(new Set(wanted).size).toBe(wanted.length);
  });

  it("marks every one as for TravelKind to supply", () => {
    for (const { key, body } of blocks) {
      expect(body, key).toMatch(/^\[(Subject|Body) — TravelKind to supply: [^\]]+\]$/);
    }
  });

  it("says which email, and which part of it, each is for", () => {
    expect(new Set(blocks.map(({ body }) => body)).size).toBe(blocks.length);
    expect(blocks.find(({ key }) => key === "email.admin.invited.body")?.body).toBe(
      "[Body — TravelKind to supply: the email that invites an Admin]",
    );
  });
});
