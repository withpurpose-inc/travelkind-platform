// .env.example is the list of settings. It must stay complete and usable.
import { describe, expect, it } from "vitest";
import { exampleEnv } from "../../../../tools/example-env";
import { problemsWith } from "./problems";
import { PRODUCTION } from "./settings";

const example = exampleEnv();

describe(".env.example", () => {
  it("names exactly the settings the loader reads", () => {
    // refused.test.ts proves the loader needs each of these.
    expect(Object.keys(example).sort()).toEqual(Object.keys(PRODUCTION).sort());
  });

  it("starts a developer machine as it stands", () => {
    expect(problemsWith(example)).toEqual([]);
  });

  it("cannot run production as it stands", () => {
    const names = problemsWith({ ...example, APP_ENV: "production" }).map(
      (problem) => problem.split(":")[0],
    );
    expect(names).toEqual([
      "APP_URL",
      "DATABASE_URL",
      "AUTH_SECRET",
      "SMTP_USER",
      "SMTP_PASSWORD",
      "STORAGE_ENDPOINT",
      "STORAGE_PUBLIC_BASE_URL",
    ]);
  });
});
