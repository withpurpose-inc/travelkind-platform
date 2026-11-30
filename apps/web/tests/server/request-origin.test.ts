// Which requests that change something are turned away for coming from elsewhere.
import { describe, expect, it } from "vitest";
import { isForeignWrite } from "@/server/request-origin";

const APP = "app.example.test";

function request(
  path: string,
  { method = "POST", headers = {} }: { method?: string; headers?: Record<string, string> } = {},
) {
  return new Request(`https://${APP}${path}`, { method, headers: { host: APP, ...headers } });
}

const from = (origin: string) => ({ headers: { origin } });

describe("a request that changes something", () => {
  it.each(["POST", "PUT", "PATCH", "DELETE"])("is let in from the app itself: %s", (method) => {
    const own = request("/api/profile", { method, ...from(`https://${APP}`) });
    expect(isForeignWrite(own)).toBe(false);
  });

  it.each(["POST", "PUT", "PATCH", "DELETE"])("is turned away from elsewhere: %s", (method) => {
    const foreign = request("/api/profile", { method, ...from("https://evil.example.test") });
    expect(isForeignWrite(foreign)).toBe(true);
  });

  it.each([
    ["no origin", {}],
    ["an origin the browser hides", { origin: "null" }],
    ["something that is no address", { origin: APP }],
    ["another port of the app's host", { origin: `https://${APP}:8443` }],
    ["a host that only begins like the app's", { origin: `https://${APP}.evil.test` }],
  ])("is turned away with %s", (_, headers) => {
    expect(isForeignWrite(request("/api/profile", { headers }))).toBe(true);
  });

  it("is turned away when nothing says which host was asked", () => {
    const nameless = new Request(`https://${APP}/api/profile`, {
      method: "POST",
      headers: { origin: `https://${APP}` },
    });
    expect(isForeignWrite(nameless)).toBe(true);
  });

  it.each([APP, `${APP}, inner-proxy:8080`])(
    "is let in when a proxy in front says the host asked was %j",
    (forwarded) => {
      const headers = {
        host: "internal:3000",
        "x-forwarded-host": forwarded,
        origin: `https://${APP}`,
      };
      expect(isForeignWrite(request("/api/profile", { headers }))).toBe(false);
    },
  );

  it.each([`${APP}:443`, APP.toUpperCase()])(
    "is let in when the same host is written another way: %s",
    (host) => {
      const headers = { host, origin: `https://${APP}` };
      expect(isForeignWrite(request("/api/profile", { headers }))).toBe(false);
    },
  );

  it.each(["", "not a host", `${APP}:nine`])(
    "is turned away when the host asked reads as %j",
    (host) => {
      const headers = { host, origin: `https://${APP}` };
      expect(isForeignWrite(request("/api/profile", { headers }))).toBe(true);
    },
  );

  // Pages take requests too, so the rule is not for one folder.
  it("is turned away from elsewhere wherever it is sent", () => {
    expect(isForeignWrite(request("/contact", from("https://evil.example.test")))).toBe(true);
  });
});

describe("what is let in from anywhere", () => {
  it.each(["GET", "HEAD", "OPTIONS"])("a request that only asks: %s", (method) => {
    const asking = request("/api/health", { method, ...from("https://evil.example.test") });
    expect(isForeignWrite(asking)).toBe(false);
  });

  // Their callers are not browsers, and prove who they are themselves.
  it.each(["/api/jobs/run", "/api/webhooks/payments/stripe", "/api/webhooks/email/mailgun"])(
    "a call to %s",
    (path) => {
      expect(isForeignWrite(request(path))).toBe(false);
    },
  );

  it.each([
    "/api/jobs/run/again",
    "/api/jobs/runner",
    "/api/webhooks",
    "/api/webhooks-of-ours",
    "/api/webhooks/../profile",
    "/api/jobs/%72un",
  ])("but not %s", (path) => {
    expect(isForeignWrite(request(path))).toBe(true);
  });
});
