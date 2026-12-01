import { describe, expect, it } from "vitest";
import { releaseDatabaseUrl } from "../../src/config/release";

describe("what a release step is given", () => {
  it("is the database's address, whatever else there is", () => {
    const DATABASE_URL = "postgres://owner@db.example.test/app";
    expect(releaseDatabaseUrl({ DATABASE_URL, APP_ENV: "production" })).toBe(DATABASE_URL);
  });

  it.each([{}, { DATABASE_URL: "" }])("is refused without one: %j", (environment) => {
    expect(() => releaseDatabaseUrl(environment)).toThrow("DATABASE_URL is not set");
  });
});
