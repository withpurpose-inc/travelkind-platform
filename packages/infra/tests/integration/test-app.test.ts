// The app the end-to-end tests of the job modes are given (tools/test-app.ts).
import { describe, expect, it, vi } from "vitest";
import { createTestApp } from "../../../../tools/test-app";
import type * as testDatabase from "../../../../tools/test-database";
import { createTestDatabase, query } from "../../../../tools/test-database";

// The real one, noting each database it makes.
vi.mock("../../../../tools/test-database", async (importOriginal) => {
  const real = await importOriginal<typeof testDatabase>();
  return { ...real, createTestDatabase: vi.fn(real.createTestDatabase) };
});

describe("the test app", () => {
  it("leaves no database behind when the release step fails", async () => {
    // The first step, the migrations, has no database to work on.
    await expect(createTestApp({ DATABASE_URL: "" })).rejects.toThrow("DATABASE_URL");
    const made = await vi.mocked(createTestDatabase).mock.results[0].value;
    await expect(query(made.url, "SELECT 1")).rejects.toThrow("does not exist");
  });

  it("drops its database even when its mail can't be removed", async () => {
    const app = await createTestApp();
    vi.spyOn(app.mail, "remove").mockRejectedValue(new Error("no mail catcher"));
    await expect(app.drop()).rejects.toThrow("no mail catcher");
    await expect(query(app.url, "SELECT 1")).rejects.toThrow("does not exist");
  });
});
