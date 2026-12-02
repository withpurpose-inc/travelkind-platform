// A worker that fails while stopping. No real service can be made to fail then,
// so the app's services and the reporting library are stood in for.
import { afterEach, expect, it, vi } from "vitest";

const failure = new Error("the queue would not close");
const sentry = vi.hoisted(() => ({
  init: vi.fn(),
  captureException: vi.fn(),
  close: vi.fn<() => Promise<boolean>>(),
}));
vi.mock("@sentry/node", () => sentry);
vi.mock("@travelkind/infra", () => ({
  captureConsole: () => {},
  loadConfigOrExit: () => ({ appEnv: "ci", errorReporting: {} }),
  createLogger: () => ({ info: vi.fn(), error: vi.fn() }),
  createServices: () => ({
    startWorker: async () => ({ stop: () => Promise.reject(failure) }),
    close: async () => {},
  }),
}));

afterEach(() => vi.restoreAllMocks());

it("sends its report before it ends", async () => {
  // Kept from the process running the tests.
  const asked: Array<(signal: string) => void> = [];
  const listen = process.on.bind(process);
  vi.spyOn(process, "on").mockImplementation((event, listener) => {
    if (event !== "SIGTERM" && event !== "SIGINT") return listen(event, listener);
    asked.push(listener);
    return process;
  });
  const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);
  let sent = () => {};
  sentry.close.mockImplementation(() => new Promise((resolve) => (sent = () => resolve(true))));

  await import("../src/main");
  asked[0]("SIGTERM");

  await vi.waitFor(() => expect(sentry.close).toHaveBeenCalledOnce());
  expect(sentry.captureException).toHaveBeenCalledExactlyOnceWith(failure);
  // Not while the report is still on its way.
  expect(exit).not.toHaveBeenCalled();
  sent();
  await vi.waitFor(() => expect(exit).toHaveBeenCalledExactlyOnceWith(1));
});
