// Each recipient rule of docs/05, as it is written there.
import { describe, expect, it } from "vitest";
import {
  carriedBy,
  NOTIFICATION_RULES,
  purposeFor,
  ROLES,
  SIGN_IN_TEMPLATES,
  type NotificationEvent,
} from "../../src";

const CATALOGUE: ReadonlyArray<[NotificationEvent, object, "code" | "link" | undefined]> = [
  [
    "account.code_requested",
    { volunteer: "action", host_member: "action", admin: "action" },
    "code",
  ],
  [
    "account.new_email_code",
    { volunteer: "action", host_member: "action", admin: "action" },
    "code",
  ],
  [
    "account.email_changed",
    { volunteer: "information", host_member: "information", admin: "information" },
    undefined,
  ],
  ["admin.invited", { admin: "action" }, "link"],
  ["organisation.details_completed", { host_member: "information" }, "link"],
  ["host.activated", { host_member: "information" }, "link"],
  ["placement.submitted", { host_member: "information", admin: "action" }, "link"],
  ["placement.changes_requested", { host_member: "action" }, "link"],
  ["placement.published", { host_member: "information" }, "link"],
  [
    "application.submitted",
    { volunteer: "information", host_member: "action", admin: "information" },
    "link",
  ],
  ["application.selected", { volunteer: "action", admin: "information" }, "link"],
  ["application.not_selected", { volunteer: "information", admin: "information" }, "link"],
  [
    "application.committed",
    { volunteer: "action", host_member: "information", admin: "information" },
    "link",
  ],
  ["application.declined", { host_member: "information", admin: "information" }, "link"],
  ["application.withdrawn", { host_member: "information", admin: "information" }, "link"],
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

  it("name the messages that sign someone in", () => {
    expect(SIGN_IN_TEMPLATES).toEqual([
      "account.code_requested",
      "account.new_email_code",
      "admin.invited",
    ]);
  });

  it("say what is asked of a recipient", () => {
    expect(purposeFor("account.code_requested", "host_member")).toBe("action");
    expect(purposeFor("host.activated", "host_member")).toBe("information");
  });

  it("say nothing is carried by a template no event has", () => {
    expect(carriedBy("unknown.example")).toBeUndefined();
  });
});
