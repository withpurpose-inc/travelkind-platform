// The route that tells the browser where to report errors.
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/error-reporting/route";
import { exampleEnv } from "../../../../tools/example-env";

vi.mock("next/server", () => ({ connection: vi.fn(async () => {}) }));

afterEach(() => vi.unstubAllEnvs());

describe("the error reporting route", () => {
  it.each([
    ["", 204],
    ["https://key@errors.example.test/1", 200],
  ])("answers a server set up with %j with %i", async (dsn, status) => {
    for (const [name, value] of Object.entries({ ...exampleEnv(), SENTRY_DSN: dsn })) {
      vi.stubEnv(name, value);
    }
    expect((await GET()).status).toBe(status);
  });
});
