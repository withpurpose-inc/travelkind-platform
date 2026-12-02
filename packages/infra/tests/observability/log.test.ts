// The app's log.
import { afterEach, describe, expect, it, vi } from "vitest";
import { captureConsole, createLogger } from "../../src";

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
    ["info", "stdout"],
    ["warn", "stderr"],
    ["error", "stderr"],
  ] as const)("writes %s entries to the process's %s by default", (level, stream) => {
    const written = vi.spyOn(process[stream], "write").mockImplementation(() => true);
    createLogger().printed(level, ["hello"]);
    expect(written).toHaveBeenCalledExactlyOnceWith(
      expect.stringMatching(/"message":"hello".*\n$/),
    );
  });
});

describe("what is printed to the console", () => {
  const METHODS = ["debug", "log", "info", "warn", "error", "trace", "dir"] as const;
  const own = Object.fromEntries(METHODS.map((method) => [method, console[method]]));
  afterEach(() => void Object.assign(console, own));

  // The console as captured, and what then reaches the log.
  function captured() {
    const { log, lines, entries } = setUp();
    captureConsole(log);
    return { lines, entries };
  }

  it.each([
    ["debug", "info"],
    ["log", "info"],
    ["info", "info"],
    ["trace", "info"],
    ["dir", "info"],
    ["warn", "warn"],
    ["error", "error"],
  ] as const)("goes to the log from console.%s, as %s", (method, level) => {
    const { lines, entries } = captured();
    console[method]("hello");
    expect(lines.map(([written]) => written)).toEqual([level]);
    expect(entries()[0]).toMatchObject({ level, message: "hello" });
    expect(entries()[0]).not.toHaveProperty("error");
  });

  // As a framework prints one it caught: its own mark, then the error.
  it("keeps of an error only its words, stack and causes", () => {
    const { lines, entries } = captured();
    const cause = new Error("Failed query: select 1\nparams: held-token");
    Object.assign(cause, { params: ["held-token"] });
    const error = new Error("Failed to get session", { cause });
    Object.assign(error, { body: { sent: "held-token" } });
    console.error("\u001b[31m⨯\u001b[39m", error);
    expect(entries()[0]).toMatchObject({
      level: "error",
      message: "⨯ Failed to get session",
      error: { message: "Failed to get session", cause: { name: "Error" } },
    });
    expect(entries()[0]).toHaveProperty("error.cause.stack");
    expect(lines[0][1]).toContain("params: [removed]");
    expect(lines[0][1]).not.toContain("held-token");
  });

  it("keeps of a second error no more than of the first", () => {
    const { lines } = captured();
    const second = new Error("and then", { cause: new Error("because of that") });
    Object.assign(second, { params: ["held-token"] });
    console.error(new Error("first"), second);
    expect(lines).toHaveLength(1);
    expect(lines[0][1]).toContain("and then");
    expect(lines[0][1]).toContain("because of that");
    expect(lines[0][1]).not.toContain("held-token");
  });

  it("fills in a pattern, on one line", () => {
    const { lines, entries } = captured();
    console.log("%s of %d\nand more", "one", 2);
    expect(entries()[0]).toMatchObject({ message: "one of 2\nand more" });
    expect(lines[0][1]).not.toContain("\n");
  });

  it.each([
    ["a value under a secret name", { token: "held-token" }],
    ["the values of a query", { query: "select 1", params: ["held-token"] }],
    [
      "an error held within it",
      { held: Object.assign(new Error("x"), { detail: "Key (code)=(held-token) exists." }) },
    ],
    ["an address", "held-token@example.test"],
  ])("takes %s out", (_, given) => {
    const { lines } = captured();
    console.warn("seen:", given);
    expect(lines[0][1]).not.toContain("held-token");
  });
});
