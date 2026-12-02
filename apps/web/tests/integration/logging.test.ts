// What leaves the built web app when the database fails under a request: what it
// prints, Next.js's own copy of what a page throws among it, and what it sends
// to the error reporting service (docs/02, ADR-11).
import { createHmac, randomBytes } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { errorIngest } from "../../../../tools/error-ingest";
import { exampleEnv } from "../../../../tools/example-env";
import { ABSENT_DATABASE } from "../../../../tools/failing-database";
import { startWebServer } from "../../../../tools/web-server";

const EXAMPLE = exampleEnv();
// The cookie of a sign-in, signed as the sign-in library signs it, so that the
// app asks the database for it.
const TOKEN = randomBytes(24).toString("hex");
const signature = createHmac("sha256", EXAMPLE.AUTH_SECRET!).update(TOKEN).digest("base64");
const COOKIE = `auth.session_token=${encodeURIComponent(`${TOKEN}.${signature}`)}`;
// Reports are on their way for a moment.
const PATIENCE = { timeout: 15_000 };

let ingest: Awaited<ReturnType<typeof errorIngest>>;
let server: Awaited<ReturnType<typeof startWebServer>>;
beforeAll(async () => {
  ingest = await errorIngest();
  server = await startWebServer({
    ...EXAMPLE,
    DATABASE_URL: ABSENT_DATABASE,
    SENTRY_DSN: ingest.dsn,
  });
});
afterAll(async () => {
  await server?.stop();
  await ingest?.close();
});

describe("a request the database fails", () => {
  it.each(["/sign-in", "/volunteer"])(
    "is told of in lines of the log, without the sign-in asked about: %s",
    async (path) => {
      const before = server.printed().length;
      await fetch(`${server.url}${path}`, { headers: { cookie: COOKIE } });
      // The query that failed was the one for the sign-in, and Next.js has
      // printed its own copy, which it marks.
      await vi.waitFor(() => {
        const since = server.printed().slice(before);
        expect(since).toContain("auth_session");
        expect(since).toContain("params: [removed]");
        expect(since).toContain("⨯");
      }, PATIENCE);
      const lines = server.printed().slice(before).trim().split("\n");
      for (const line of lines) expect(() => JSON.parse(line) as object, line).not.toThrow();
      expect(server.printed()).not.toContain(TOKEN);
    },
  );

  it("is reported without the sign-in asked about", async () => {
    await fetch(`${server.url}/sign-in`, { headers: { cookie: COOKIE } });
    await vi.waitFor(() => expect(ingest.received()).toContain("auth_session"), PATIENCE);
    expect(ingest.received()).not.toContain(TOKEN);
  });
});
