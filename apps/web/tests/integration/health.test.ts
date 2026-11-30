// The health routes against a real database, and one that stops answering.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as deliveryHealth } from "@/app/api/health/jobs/route";
import { GET as health } from "@/app/api/health/route";
import { closeServices } from "@/server/services";
import { silentServer, stallingDatabase } from "../../../../tools/silent-database";
import { createTestApp } from "../../../../tools/test-app";
import { query } from "../../../../tools/test-database";

const asked = vi.hoisted(() => ({ forARequest: vi.fn(async () => {}) }));
vi.mock("next/server", () => ({ connection: asked.forARequest }));

let app: Awaited<ReturnType<typeof createTestApp>>;
const closing: Array<() => Promise<void>> = [];
const logged = vi.fn();

beforeEach(async () => {
  app = await createTestApp();
  for (const [name, value] of Object.entries(app.env)) vi.stubEnv(name, value);
  vi.spyOn(console, "error").mockImplementation(logged);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  try {
    // The stand-ins first: closing the services would wait on a query one holds.
    for (const close of closing.splice(0)) await close();
    await closeServices();
  } finally {
    await app.drop();
  }
});

// What a route answers: all of it, so that nothing slips into one.
async function ask(route: () => Promise<Response>) {
  const response = await route();
  return {
    status: response.status,
    cache: response.headers.get("Cache-Control"),
    body: await response.text(),
  };
}

const WELL = { status: 200, cache: "no-store", body: "" };
const UNWELL = { status: 503, cache: "no-store", body: "" };

// As if the saved messages had been waiting for that long.
const waited = (interval: string) =>
  query(app.url, `UPDATE notification SET created_at = created_at - interval '${interval}'`);

describe("the health routes", () => {
  it("answer that all is well, anew for each request", async () => {
    await expect(ask(health)).resolves.toEqual(WELL);
    await expect(ask(deliveryHealth)).resolves.toEqual(WELL);
    expect(asked.forARequest).toHaveBeenCalledTimes(2);
    expect(logged).not.toHaveBeenCalled();
  });

  it("answer that neither is, when the database can't be reached", async () => {
    // Nothing listens on port 1.
    vi.stubEnv("DATABASE_URL", "postgresql://app:app@127.0.0.1:1/app");
    await expect(ask(health)).resolves.toEqual(UNWELL);
    await expect(ask(deliveryHealth)).resolves.toEqual(UNWELL);
    expect(logged).toHaveBeenCalledTimes(2);
  });

  it("answer in good time for a database that never answers", async () => {
    const silent = await silentServer();
    closing.push(silent.close);
    vi.stubEnv("DATABASE_URL", silent.url);
    const started = Date.now();
    await expect(ask(health)).resolves.toEqual(UNWELL);
    expect(Date.now() - started).toBeLessThan(8000);
  });

  it("notice a database that stops answering, and one that is back", async () => {
    const way = await stallingDatabase(app.url);
    closing.push(way.close);
    vi.stubEnv("DATABASE_URL", way.url);
    await expect(ask(health)).resolves.toEqual(WELL);
    way.stall();
    const started = Date.now();
    await expect(ask(health)).resolves.toEqual(UNWELL);
    expect(Date.now() - started).toBeLessThan(8000);
    way.resume();
    await expect(ask(health)).resolves.toEqual(WELL);
  });

  it("answer that messages are stalled, leaving the app itself well", async () => {
    await app.sendTestEmail();
    await waited("14 minutes");
    await expect(ask(deliveryHealth)).resolves.toEqual(WELL);
    await waited("2 minutes");
    await expect(ask(deliveryHealth)).resolves.toEqual(UNWELL);
    await expect(ask(health)).resolves.toEqual(WELL);
    // Not an error, so nothing to log.
    expect(logged).not.toHaveBeenCalled();
  });

  it("answer that all is well once the stalled message has been sent", async () => {
    await app.sendTestEmail();
    await waited("1 hour");
    await expect(ask(deliveryHealth)).resolves.toEqual(UNWELL);
    // A trigger run sends it.
    await app.sendTestEmail({ mode: "trigger" });
    await expect(ask(deliveryHealth)).resolves.toEqual(WELL);
  });
});
