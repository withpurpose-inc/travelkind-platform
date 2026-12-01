// What counts as the library refusing, and what as something gone wrong.
import { APIError } from "better-auth/api";
import { describe, expect, it } from "vitest";
import { unlessRefused } from "../../../src/adapters/auth/better-auth/refusal";

const failing = (error: Error) => unlessRefused(Promise.reject(error));

describe("a call to the library", () => {
  it("answers with what the library answers", async () => {
    await expect(unlessRefused(Promise.resolve("answer"))).resolves.toBe("answer");
  });

  it.each(["BAD_REQUEST", "UNAUTHORIZED", "CONFLICT", "TOO_MANY_REQUESTS"] as const)(
    "answers with nothing when refused as %s",
    async (status) => {
      await expect(failing(new APIError(status))).resolves.toBeUndefined();
    },
  );

  it.each(["INTERNAL_SERVER_ERROR", "SERVICE_UNAVAILABLE"] as const)(
    "fails on the library's own %s",
    async (status) => {
      const error = new APIError(status);
      await expect(failing(error)).rejects.toBe(error);
    },
  );

  it("fails on any other error", async () => {
    const error = new Error("The database is away.");
    await expect(failing(error)).rejects.toBe(error);
  });
});
