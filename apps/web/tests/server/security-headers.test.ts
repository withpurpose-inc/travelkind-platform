// The headers every answer carries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { headerList } from "@/server/security-headers";
import { exampleEnv } from "../../../../tools/example-env";

const DSN = "https://key@errors.example.test:8443/42";

// The policy's directives, each with what it allows.
function policy(headers: ReadonlyArray<readonly [string, string]>) {
  const text = new Map(headers).get("Content-Security-Policy") ?? "";
  return Object.fromEntries(
    text.split("; ").map((directive) => {
      const [name, ...allowed] = directive.split(" ");
      return [name, allowed];
    }),
  );
}

describe("the security headers", () => {
  const released = headerList({ development: false });

  it("insist on an encrypted connection from then on, and on the declared types", () => {
    const headers = new Map(released);
    expect(headers.get("Strict-Transport-Security")).toBe("max-age=63072000");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
  });

  it("let a page use only what comes from the app itself", () => {
    expect(policy(released)).toEqual({
      "default-src": ["'self'"],
      // Next.js writes scripts into its pages.
      "script-src": ["'self'", "'unsafe-inline'"],
      "style-src": ["'self'", "'unsafe-inline'"],
      "img-src": ["'self'"],
      "connect-src": ["'self'"],
      "object-src": ["'none'"],
      "base-uri": ["'self'"],
      "form-action": ["'self'"],
      "frame-ancestors": ["'none'"],
    });
  });

  it("let a page send an image to where files are kept, and show those kept there", () => {
    const allowed = policy(
      headerList({
        development: false,
        storage: {
          endpoint: "https://account.storage.example.test",
          publicBaseUrl: "https://images.example.test/bucket",
        },
      }),
    );
    // Sending goes to the endpoint alone; showing to it and to the public address.
    expect(allowed["connect-src"]).toEqual(["'self'", "https://account.storage.example.test"]);
    expect(allowed["img-src"]).toEqual([
      "'self'",
      "https://account.storage.example.test",
      "https://images.example.test",
    ]);
  });

  it("let scripts be made from text only in development, which needs it", () => {
    expect(policy(headerList({ development: true }))["script-src"]).toContain("'unsafe-eval'");
    expect(policy(released)["script-src"]).not.toContain("'unsafe-eval'");
  });

  it("let the browser send reports to where they go, and nowhere else", () => {
    const allowed = policy(headerList({ development: false, dsn: DSN }));
    // The server alone: neither the key nor the project.
    expect(allowed["connect-src"]).toEqual(["'self'", "https://errors.example.test:8443"]);
    expect(allowed["script-src"]).toEqual(policy(released)["script-src"]);
  });
});

describe("the headers of the running settings", () => {
  const fresh = async () => {
    vi.resetModules();
    return (await import("@/server/security-headers")).securityHeaders;
  };
  const settings = (more: Readonly<Record<string, string>>) => {
    for (const [name, value] of Object.entries({ ...exampleEnv(), ...more })) {
      vi.stubEnv(name, value);
    }
  };

  beforeEach(() => settings({ SENTRY_DSN: DSN }));
  afterEach(() => vi.unstubAllEnvs());

  it("name the reporting server the settings name", async () => {
    const headers = (await fresh())();
    expect(policy(headers)["connect-src"]).toContain("https://errors.example.test:8443");
    expect(policy(headers)["script-src"]).not.toContain("'unsafe-eval'");
  });

  it("know development when they see it", async () => {
    vi.stubEnv("NODE_ENV", "development");
    expect(policy((await fresh())())["script-src"]).toContain("'unsafe-eval'");
  });

  it("are worked out once: the settings don't change while the app runs", async () => {
    const securityHeaders = await fresh();
    const first = securityHeaders();
    settings({ SENTRY_DSN: "" });
    expect(securityHeaders()).toBe(first);
  });
});
