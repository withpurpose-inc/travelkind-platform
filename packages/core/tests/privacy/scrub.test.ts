// What is taken out of anything logged or reported, and what stays.
import { describe, expect, it } from "vitest";
import { scrubError, scrubText, scrubValue } from "../../src";

describe("scrubbing text", () => {
  it.each([
    ["an email address", "No mail for jo.o'neil+x@mail.example.test.", "No mail for [email]."],
    ["an address in brackets", "550 <someone@example.test>: unknown", "550 <[email]>: unknown"],
    [
      "an address with its @ encoded",
      "GET /people/jo%40example.test failed",
      "GET /people/[email] failed",
    ],
    [
      "an address whose name holds an encoded @ as well",
      "GET /people/jo%40home%40example.test failed",
      "GET /people/[email] failed",
    ],
    ["a quoted address", "no such user 'jo@example.test'", "no such user '[email]'"],
    [
      "a database password",
      "cannot reach postgresql://app:s3cret@db.example.test:5432/app",
      "cannot reach postgresql://[removed]@db.example.test:5432/app",
    ],
    [
      "a link's query",
      "sent https://app.test/verify?token=abc123&u=1 today",
      "sent https://app.test/verify?[removed] today",
    ],
    [
      "a link's fragment",
      "see https://app.test/reset#key=abc",
      "see https://app.test/reset?[removed]",
    ],
    [
      "a token in a path",
      "GET https://app.test/reset/9f8e7d6c5b4a39281706f5e4d3c2b1a0/done",
      "GET https://app.test/reset/[removed]/done",
    ],
    [
      "a query on its own",
      "asked with ?code=abc&next=1",
      "asked with ?code=[removed]&next=[removed]",
    ],
    // As a browser records the pages someone moves between.
    ["a path's query", "left /verify?code=abc&next=1 early", "left /verify?[removed] early"],
    ["a path's fragment", "/reset#code=abc", "/reset?[removed]"],
    [
      "a token in a path with no host",
      'GET "/reset/9f8e7d6c5b4a39281706f5e4d3c2b1a0/done"',
      'GET "/reset/[removed]/done"',
    ],
    ["a path named after a colon", "route:/verify?code=abc", "route:/verify?[removed]"],
    [
      "an address with no scheme",
      "see //app.test/verify#code=abc",
      "see //app.test/verify?[removed]",
    ],
    [
      "a token after an equals sign",
      "to=/reset/9f8e7d6c5b4a39281706f5e4d3c2b1a0",
      "to=/reset/[removed]",
    ],
    ["a bearer token", "sent Bearer abc.def-ghi", "sent Bearer [removed]"],
    ["basic credentials", "Basic dXNlcjpwYXNz was refused", "Basic [removed] was refused"],
    [
      "a database password with an @ in it",
      "cannot reach postgresql://app:pa@ss@localhost:5432/app",
      "cannot reach postgresql://[removed]@localhost:5432/app",
    ],
    // What someone typed may run over several lines.
    [
      "every line of a failed query's values",
      "Failed query: insert\nparams: a note\nwith a second line\n    at run (db.js:1:1)",
      "Failed query: insert\nparams: [removed]\n    at run (db.js:1:1)",
    ],
    [
      "every line of the values at the end of a message",
      "Failed query: insert\nparams: 12 High Street\nSpringfield",
      "Failed query: insert\nparams: [removed]",
    ],
    [
      "the values of a failed query",
      'Failed query: select 1\nparams: someone@example.test,{"a":1}\n    at run',
      "Failed query: select 1\nparams: [removed]\n    at run",
    ],
  ])("takes out %s", (_, given, left) => {
    expect(scrubText(given)).toBe(left);
  });

  it.each([
    "The job email.send ran for longer than 120 seconds",
    "Notification 0d3b9c1e-1f2a-4b6c-8d9e-0a1b2c3d4e5f could not be delivered",
    "at file:///repo/node_modules/.pnpm/pg@8.23.1/node_modules/pg/lib/client.js:702:17",
    "at /repo/node_modules/@sentry/node/index.js",
    "https://app.test/_next/static/chunks/0a1b2c3d4e5f60718293a4b5.js",
    "https://app.test/placement/0d3b9c1e-1f2a-4b6c-8d9e-0a1b2c3d4e5f",
    "https://app.test/placements/community-garden-coordination",
    "https://app.test/api/v2/placements/summer-2027",
    "connect ECONNREFUSED 127.0.0.1:5432",
    "reported as travelkind/platform#12",
    "at /srv/app/.next/server/chunks/ssr/0a1b2c3d4e5f60718293a4b5._.js:1:2",
    "at app:///_next/server/chunks/ssr/0a1b2c3d4e5f60718293a4b5._.js:1:2",
    "at node:internal/process/task_queues:105:5",
    "/placement/0d3b9c1e-1f2a-4b6c-8d9e-0a1b2c3d4e5f",
  ])("leaves %j as it is", (text) => {
    expect(scrubText(text)).toBe(text);
  });
});

describe("scrubbing a long text", () => {
  // A log must never stall the app, whatever it is given to write.
  it.each([
    ["letters", "a".repeat(200_000)],
    ["dotted letters", "a.".repeat(100_000)],
    ["dots after an @", `a@${"b.".repeat(100_000)}1`],
    ["encoded @s one after another", "a%40".repeat(50_000)],
    // A file name is no token, which is only learnt at its dot.
    ["a long file name", `https://app.test/${"a1".repeat(100_000)}.js`],
    ["a failed query's values", `params: ${"a\n".repeat(100_000)}`],
  ])("takes a moment for %s", (_, text) => {
    const timed = () => {
      const started = Date.now();
      scrubText(text);
      return Date.now() - started;
    };
    // A busy machine can only add time, so the quickest of a few tries is the
    // nearest to what the work costs. Work that takes too long does every time.
    expect(Math.min(timed(), timed(), timed())).toBeLessThan(1000);
  });
});

describe("scrubbing a report", () => {
  it("scrubs every string in it, however deep", () => {
    const report = { a: ["to a@example.test"], b: { c: "Bearer xyz" }, n: 3, no: null };
    expect(scrubValue(report)).toEqual({
      a: ["to [email]"],
      b: { c: "Bearer [removed]" },
      n: 3,
      no: null,
    });
    expect(report.a).toEqual(["to a@example.test"]);
  });

  it.each([
    "password",
    "smtpPass",
    "triggerSecret",
    "token",
    "Authorization",
    "cookie",
    "credentials",
    "apiKey",
    "api_key",
    "link",
    "SENTRY_DSN",
  ])("takes out whatever is under %s", (name) => {
    expect(scrubValue({ [name]: { any: 1 } })).toEqual({ [name]: "[removed]" });
  });

  it("keeps what is under other names, and what is not plain data", () => {
    const at = new Date(0);
    const kept = scrubValue({ queue: "email.send", token: undefined, at });
    expect(kept).toStrictEqual({ queue: "email.send", token: undefined, at });
  });

  it("keeps of an error held within it only what it keeps of any error", () => {
    const held = new Error("to a@example.test failed", { cause: new Error("Bearer xyz") });
    Object.assign(held, { detail: "Key (code_hash)=(held-value) already exists." });
    const [kept] = scrubValue({ all: [held] }).all;
    expect(kept).toMatchObject({
      message: "to [email] failed",
      cause: { message: "Bearer [removed]" },
    });
    expect(kept).not.toHaveProperty("detail");
    expect(held).toHaveProperty("detail");
  });

  it("copes with data that holds itself, without calling a repeat that", () => {
    const shared = { x: 1 };
    const loop: { self?: object; one: object; two: object } = { one: shared, two: shared };
    loop.self = loop;
    expect(scrubValue(loop)).toEqual({ one: shared, two: shared, self: "[circular]" });
  });
});

describe("scrubbing an error", () => {
  it("scrubs its words and its causes', and carries nothing else", () => {
    const cause = new Error("duplicate for a@example.test");
    const error = new TypeError("to b@example.test failed", { cause });
    Object.assign(error, { recipient: "c@example.test" });
    const cleaned = scrubError(error);
    expect(cleaned).toMatchObject({
      name: "TypeError",
      message: "to [email] failed",
      cause: { message: "duplicate for [email]" },
    });
    expect(cleaned.stack).toContain("to [email] failed");
    expect(cleaned.stack).not.toContain("@example.test");
    expect(cleaned).not.toHaveProperty("recipient");
    expect(error.message).toBe("to b@example.test failed");
  });

  it("ends a chain of causes that comes back on itself", () => {
    const first = new Error("to a@example.test");
    const second = new Error("because", { cause: first });
    first.cause = second;
    const cleaned = scrubError(first);
    expect(cleaned).toMatchObject({ message: "to [email]", cause: { message: "because" } });
    expect((cleaned.cause as Error).cause).toBeUndefined();
  });

  it("leaves out a cause that is not an error", () => {
    expect(scrubError(new Error("x", { cause: "a@example.test" })).cause).toBeUndefined();
  });
});
