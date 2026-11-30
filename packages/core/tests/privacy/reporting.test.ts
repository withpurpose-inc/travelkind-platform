// The settings every error report is sent with.
import { describe, expect, it } from "vitest";
import { privateReporting } from "../../src";

const settings = privateReporting({ dsn: "https://key@errors.example.test/1", environment: "ci" });

describe("the reporting settings", () => {
  it("send to the address given, naming the environment", () => {
    expect(settings).toMatchObject({
      dsn: "https://key@errors.example.test/1",
      environment: "ci",
    });
  });

  it("collect nothing about who someone is", () => {
    expect(settings.dataCollection).toMatchObject({
      userInfo: false,
      databaseQueryData: false,
      queues: false,
      httpBodies: [],
      cookies: false,
      urlQueryParams: false,
    });
    expect(settings.dataCollection.httpHeaders.deny).toContain("-ip");
  });

  it.each(["beforeSend", "beforeBreadcrumb"] as const)("scrub in %s", (step) => {
    const sent = settings[step]({ message: "to a@example.test" });
    expect(sent).toEqual({ message: "to [email]" });
  });
});
