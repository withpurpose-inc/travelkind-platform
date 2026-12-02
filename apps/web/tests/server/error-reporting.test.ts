// The web server's log and error reports.
import * as Sentry from "@sentry/nextjs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onRequestError, register } from "@/instrumentation";
import {
  answerReportingSettings,
  report,
  reportRequestError,
  startErrorReporting,
} from "@/server/error-reporting";
import { exampleEnv } from "../../../../tools/example-env";

vi.mock("@sentry/nextjs", () => ({
  init: vi.fn(),
  captureException: vi.fn(),
  captureRequestError: vi.fn(),
}));
const asked = vi.hoisted(() => ({ forARequest: vi.fn(async () => {}) }));
vi.mock("next/server", () => ({ connection: asked.forARequest }));

const DSN = "https://key@errors.example.test/1";
const logged = vi.fn();

const settings = (more: Readonly<Record<string, string>> = {}) => {
  for (const [name, value] of Object.entries({ ...exampleEnv(), ...more })) vi.stubEnv(name, value);
};

beforeEach(() => {
  vi.spyOn(process.stderr, "write").mockImplementation(logged);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

const REQUEST = {
  path: "/placements",
  method: "GET",
  headers: { cookie: "session=abc" },
};
const CONTEXT = {
  routerKind: "App Router",
  routePath: "/placements",
  routeType: "render",
  revalidateReason: undefined,
} as const;

describe("starting the log", () => {
  const own = { ...console };
  afterEach(() => void Object.assign(console, own));

  it("leaves the console as it is outside a deployment", async () => {
    settings({ NEXT_RUNTIME: "nodejs", NODE_ENV: "development" });
    await register();
    expect(console.error).toBe(own.error);
  });

  it("takes in what is printed to the console in a deployment", async () => {
    settings({ NEXT_RUNTIME: "nodejs", NODE_ENV: "production" });
    await register();
    console.error("printed by a library for a@example.test");
    expect(logged).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining('"message":"printed by a library for [email]"'),
    );
  });

  // Error reporting watches the console too: it has to wrap the log's, which
  // would otherwise replace its watch.
  it("does so before error reporting starts", async () => {
    settings({ NEXT_RUNTIME: "nodejs", NODE_ENV: "production", SENTRY_DSN: DSN });
    let watched = own.error;
    vi.mocked(Sentry.init).mockImplementationOnce(() => {
      watched = console.error;
      return undefined;
    });
    await register();
    expect(watched).not.toBe(own.error);
  });
});

describe("starting error reporting", () => {
  it("starts nothing without an address", () => {
    settings();
    startErrorReporting();
    expect(Sentry.init).not.toHaveBeenCalled();
  });

  it("sends to the address given, privately", () => {
    settings({ SENTRY_DSN: DSN });
    startErrorReporting();
    expect(Sentry.init).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ dsn: DSN, environment: "local", beforeSend: expect.any(Function) }),
    );
  });

  it("starts with the server, on Node only", async () => {
    settings({ SENTRY_DSN: DSN, NEXT_RUNTIME: "edge" });
    await register();
    expect(Sentry.init).not.toHaveBeenCalled();
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    await register();
    expect(Sentry.init).toHaveBeenCalledOnce();
  });
});

describe("an error", () => {
  it("is logged and reported", () => {
    const error = new Error("for a@example.test");
    report(error);
    expect(Sentry.captureException).toHaveBeenCalledExactlyOnceWith(error);
    expect(logged).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("for [email]"));
  });

  it("caught while answering a request is logged by its route, and reported", async () => {
    const error = new Error("render failed");
    await reportRequestError(error, REQUEST, CONTEXT);
    expect(Sentry.captureRequestError).toHaveBeenCalledExactlyOnceWith(error, REQUEST, CONTEXT);
    const [line] = logged.mock.calls[0] as [string];
    expect(JSON.parse(line)).toMatchObject({
      message: "render failed",
      method: "GET",
      route: "/placements",
    });
    expect(line).not.toContain("session=abc");
  });

  it.each([
    ["nodejs", 1],
    ["edge", 0],
  ])("is handed on by Next.js on %s", async (runtime, times) => {
    vi.stubEnv("NEXT_RUNTIME", runtime);
    await onRequestError(new Error("x"), REQUEST, CONTEXT);
    expect(Sentry.captureRequestError).toHaveBeenCalledTimes(times);
  });
});

describe("what the browser is told", () => {
  it("is nothing where errors are reported nowhere", async () => {
    settings();
    const answer = await answerReportingSettings();
    expect(answer.status).toBe(204);
    expect(answer.headers.get("Cache-Control")).toBe("public, max-age=3600");
    expect(asked.forARequest).toHaveBeenCalledOnce();
  });

  it("is the address and the environment, and nothing else", async () => {
    settings({ SENTRY_DSN: DSN });
    const answer = await answerReportingSettings();
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ dsn: DSN, environment: "local" });
    expect(answer.headers.get("Cache-Control")).toBe("public, max-age=3600");
  });
});
