// The app's log.
import { afterEach, describe, expect, it, vi } from "vitest";
import { createLogger } from "../../src";

function setUp() {
  const lines: Array<[string, string]> = [];
  const log = createLogger((level, line) => lines.push([level, line]));
  const entries = () => lines.map(([, line]) => JSON.parse(line) as object);
  return { log, lines, entries };
}

describe("the log", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("writes one line of JSON for an entry, with when and what", () => {
    vi.useFakeTimers({ now: new Date("2030-01-01T00:00:00.000Z") });
    const { log, lines, entries } = setUp();
    log.info("Started", { queues: 2 });
    expect(entries()).toEqual([
      { time: "2030-01-01T00:00:00.000Z", level: "info", message: "Started", queues: 2 },
    ]);
    expect(lines[0][0]).toBe("info");
    expect(lines[0][1]).not.toContain("\n");
  });

  it("writes an error with its causes, and nothing else it carries", () => {
    const { log, lines, entries } = setUp();
    const cause = new Error("no such table");
    const error = new Error("Failed query", { cause });
    Object.assign(error, { params: ["secret value"] });
    log.error(error, { route: "/api/jobs/run" });
    expect(lines[0][0]).toBe("error");
    expect(entries()[0]).toMatchObject({
      level: "error",
      message: "Failed query",
      route: "/api/jobs/run",
      error: { name: "Error", message: "Failed query", cause: { message: "no such table" } },
    });
    expect(entries()[0]).toHaveProperty("error.stack");
    expect(lines[0][1]).not.toContain("secret value");
  });

  it("writes what was thrown, even when that is not an error", () => {
    const { log, entries } = setUp();
    log.error("refused for a@example.test");
    expect(entries()[0]).toMatchObject({
      message: "refused for [email]",
      error: { name: "Error", message: "refused for [email]" },
    });
  });

  it("takes private things out of every part", () => {
    const { log, lines } = setUp();
    const error = new Error("for a@example.test", { cause: new Error("Bearer abc") });
    log.error(error, { to: "b@example.test", token: "abc" });
    expect(lines[0][1]).not.toMatch(/example\.test|Bearer abc/);
    expect(lines[0][1]).toContain('"token":"[removed]"');
  });

  it("follows a chain of causes only so far", () => {
    const { log, lines } = setUp();
    const loop = new Error("again");
    loop.cause = loop;
    log.error(loop);
    expect(lines[0][1].match(/"message":"again"/g)).toHaveLength(7);
  });

  it.each([
    ["info", "log"],
    ["error", "error"],
  ] as const)("writes %s entries to console.%s by default", (level, method) => {
    const written = vi.spyOn(console, method).mockImplementation(() => {});
    const log = createLogger();
    if (level === "info") log.info("hello");
    else log.error(new Error("hello"));
    expect(written).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('"message":"hello"'));
  });
});
