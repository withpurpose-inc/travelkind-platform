// Settings for signing in, and the app's own address, that it refuses to start
// with.
import { describe, expect, it } from "vitest";
import { problemsWith } from "./problems";
import { LOCAL, outsideProduction, PRODUCTION } from "./settings";

// Valid settings for a deployed environment.
const deployed = (APP_ENV: string) =>
  APP_ENV === "production" ? PRODUCTION : outsideProduction(APP_ENV);

describe("the fake auth provider", () => {
  it("is refused in production", () => {
    expect(problemsWith({ ...PRODUCTION, AUTH_PROVIDER: "fake" })).toEqual([
      "AUTH_PROVIDER: the fake provider is not allowed in production",
    ]);
  });
});

describe("the auth secret", () => {
  it.each([
    ["31 characters", "x".repeat(31), "must be at least 32 characters"],
    ["a space inside", `${"x".repeat(32)} x`, "must be visible ASCII characters, with no spaces"],
  ])("is refused with %s", (_, AUTH_SECRET, problem) => {
    expect(problemsWith({ ...PRODUCTION, AUTH_SECRET })).toEqual([`AUTH_SECRET: ${problem}`]);
  });

  it.each(["staging", "production"])("can't be the example's in %s", (APP_ENV) => {
    const AUTH_SECRET = `local-only-${"x".repeat(32)}`;
    expect(problemsWith({ ...deployed(APP_ENV), AUTH_SECRET })).toEqual([
      "AUTH_SECRET: must not be the example's secret outside local and ci",
    ]);
  });
});

describe("the app's address", () => {
  it.each([
    "app.example.test",
    "ftp://app.example.test",
    "https://app.example.test/travelkind",
    "https://app.example.test?from=here",
    "https://app.example.test#top",
    "https://user@app.example.test",
    "https://",
  ])("is refused as %j", (APP_URL) => {
    expect(problemsWith({ ...LOCAL, APP_URL })).toEqual([
      "APP_URL: must be an http:// or https:// address with nothing after the host",
    ]);
  });

  it.each(["staging", "production"])("must be https in %s", (APP_ENV) => {
    const APP_URL = "http://app.example.test";
    expect(problemsWith({ ...deployed(APP_ENV), APP_URL })).toEqual([
      "APP_URL: must be https outside local and ci",
    ]);
  });
});
