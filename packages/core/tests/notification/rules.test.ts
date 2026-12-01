// Each recipient rule of docs/05, as it is written there.
import { describe, expect, it } from "vitest";
import { carriedBy, NOTIFICATION_RULES, ROLES, type NotificationEvent } from "../../src";

const CATALOGUE: ReadonlyArray<[NotificationEvent, object, "code" | "link" | undefined]> = [
  [
    "account.code_requested",
    { volunteer: "action", host_member: "action", admin: "action" },
    "code",
  ],
  ["admin.invited", { admin: "action" }, "link"],
  ["organisation.details_completed", { host_member: "information" }, "link"],
  ["host.activated", { host_member: "information" }, "link"],
  ["system.test_email", { admin: "information" }, undefined],
];

describe("the recipient rules", () => {
  it.each(CATALOGUE)(
    "tell %s to the recipients listed, carrying what it needs",
    (event, to, carries) => {
      expect(NOTIFICATION_RULES[event].to).toEqual(to);
      expect(carriedBy(event)).toBe(carries);
    },
  );

  it("have a test for every event", () => {
    expect(CATALOGUE.map(([event]) => event)).toEqual(Object.keys(NOTIFICATION_RULES));
  });

  it("name only roles the app has", () => {
    const named = Object.values(NOTIFICATION_RULES).flatMap((rule) => Object.keys(rule.to));
    expect(named.filter((role) => !(ROLES as ReadonlyArray<string>).includes(role))).toEqual([]);
  });

  it("say nothing is carried by a template no event has", () => {
    expect(carriedBy("seed.example")).toBeUndefined();
  });
});
