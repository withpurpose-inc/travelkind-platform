// What the real reporting library sends with the app's settings, for an error
// raised while a request is being answered. The library gathers the request's
// details itself, so only its own output shows what leaves.
import { once } from "node:events";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import * as Sentry from "@sentry/node";
import { privateReporting } from "@travelkind/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { errorIngest } from "../../../tools/error-ingest";

// Everything a visitor sends that must stay behind.
const PRIVATE = {
  "a query value": "query-value-1",
  "a cookie": "cookie-value-2",
  "a header only the app knows to be secret": "pass-value-3",
  "the visitor's address": "203.0.113.9",
  "a proxy's name for who is signed in": "user-value-6",
  "a request body": "body-value-4",
  "the link of the page before": "referer-value-5",
};

let ingest: Awaited<ReturnType<typeof errorIngest>>;

beforeAll(async () => {
  ingest = await errorIngest();
  Sentry.init({
    ...privateReporting({ dsn: ingest.dsn, environment: "ci" }),
    enableRuntimeChannelInjection: false,
  });
  const server = createServer(async (request, response) => {
    // Read first, as a handler would. The library notes a body from its "data"
    // events, and the await keeps hold of which request this is.
    await new Promise((read) => request.on("data", () => {}).on("end", read));
    Sentry.captureException(new Error("failed while answering"));
    response.end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address() as AddressInfo;
  const answer = await fetch(`http://127.0.0.1:${port}/verify?code=${PRIVATE["a query value"]}`, {
    method: "POST",
    headers: {
      // A name the library would not take for a secret.
      Cookie: `basket=${PRIVATE["a cookie"]}`,
      "X-Smtp-Pass": PRIVATE["a header only the app knows to be secret"],
      "X-Forwarded-For": PRIVATE["the visitor's address"],
      "X-Remote-User": PRIVATE["a proxy's name for who is signed in"],
      Referer: `https://app.test/reset?code=${PRIVATE["the link of the page before"]}`,
      "Content-Type": "text/plain",
    },
    body: PRIVATE["a request body"],
  });
  await answer.text();
  await Sentry.flush(5000);
  server.close();
});

afterAll(async () => {
  await Sentry.close(0);
  await ingest.close();
});

describe("a report of an error raised while answering", () => {
  // Without this, the cases below could pass with nothing sent.
  it("arrives, saying which request it was", () => {
    expect(ingest.received()).toContain("failed while answering");
    expect(ingest.received()).toMatch(/"method":"POST"/);
    expect(ingest.received()).toContain("/verify");
  });

  it.each(Object.entries(PRIVATE))("leaves behind %s", (_, value) => {
    expect(ingest.received()).not.toContain(value);
  });
});
