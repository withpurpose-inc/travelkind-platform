// The auth adapter the settings ask for. What each does is its contract's.
import { Pool } from "pg";
import { describe, expect, it, vi } from "vitest";
import { createAuthProvider } from "../../src/config/auth-provider";

const app = { url: "https://app.example.test" };

function build(auth: Parameters<typeof createAuthProvider>[0]["auth"]) {
  // Never connects: neither provider reaches the database until asked something.
  const pool = new Pool();
  const rolesOf = vi.fn(async () => []);
  const provider = createAuthProvider({ app, auth }, { pool, rolesOf, report: vi.fn() });
  return { provider, rolesOf };
}

describe("the configured auth provider", () => {
  it("is the fake when asked for, told roles under its own name", async () => {
    const { provider, rolesOf } = build({ provider: "fake" });
    expect(provider.name).toBe("fake");
    const subject = await provider.addAccount("person@example.test");
    const code = await provider.newCode("person@example.test");
    await provider.signIn("person@example.test", String(code));
    expect(rolesOf).toHaveBeenCalledWith({ provider: "fake", subject });
  });

  it("is Better Auth when asked for", () => {
    const secret = "x".repeat(32);
    expect(build({ provider: "better-auth", secret }).provider.name).toBe("better-auth");
  });
});
