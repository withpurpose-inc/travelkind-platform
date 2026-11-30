// The browser's error reporting.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const library = vi.hoisted(() => ({ init: vi.fn(), captureException: vi.fn(), loaded: vi.fn() }));
vi.mock("@sentry/nextjs", () => {
  library.loaded();
  return { init: library.init, captureException: library.captureException };
});

const TARGET = { dsn: "https://key@errors.example.test/1", environment: "ci" };
const fetched = vi.fn<typeof fetch>();

// A page as it loads: nothing yet started.
const page = () => import("@/features/error-reporting/browser");

beforeEach(() => {
  vi.resetModules();
  vi.stubGlobal("fetch", fetched);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const answers = () => fetched.mockImplementation(async () => Response.json(TARGET));

describe("the browser's error reporting", () => {
  it("fetches no library where errors are reported nowhere", async () => {
    fetched.mockImplementation(async () => new Response(null, { status: 204 }));
    const { startBrowserReporting, reportBrowserError } = await page();
    await expect(startBrowserReporting()).resolves.toBeUndefined();
    await reportBrowserError(new Error("x"));
    expect(library.loaded).not.toHaveBeenCalled();
    expect(fetched).toHaveBeenCalledExactlyOnceWith("/api/error-reporting");
  });

  it("starts the library with what the server says, privately, once", async () => {
    answers();
    const { startBrowserReporting } = await page();
    await Promise.all([startBrowserReporting(), startBrowserReporting()]);
    expect(library.init).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ ...TARGET, beforeSend: expect.any(Function) }),
    );
    expect(fetched).toHaveBeenCalledOnce();
  });

  it("reports an error, starting first if need be", async () => {
    answers();
    const { reportBrowserError } = await page();
    const error = new Error("render failed");
    await reportBrowserError(error);
    expect(library.init).toHaveBeenCalledOnce();
    expect(library.captureException).toHaveBeenCalledExactlyOnceWith(error);
  });

  it.each([
    ["the server can't be asked", () => Promise.reject(new TypeError("offline"))],
    ["the answer can't be read", () => Promise.resolve(new Response("<html>"))],
  ])("leaves the page undisturbed when %s", async (_, answer) => {
    fetched.mockImplementation(answer);
    const { reportBrowserError } = await page();
    await expect(reportBrowserError(new Error("x"))).resolves.toBeUndefined();
    expect(library.captureException).not.toHaveBeenCalled();
  });

  it("is started as the page loads", async () => {
    answers();
    await import("@/instrumentation-client");
    await vi.waitFor(() => expect(library.init).toHaveBeenCalledOnce());
  });
});
