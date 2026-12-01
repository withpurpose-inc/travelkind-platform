// The rate limit's counts in PostgreSQL.
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createRateLimiter } from "../../../src";
import { rateLimitKey } from "../../../src/repositories/rate-limit";
import { migratedDatabase } from "../schema/migrated";

const database = migratedDatabase();
const limiter = createRateLimiter({ run: (work) => database.run(work) });

const LIMIT = { max: 3, windowSeconds: 60 };

// Attempts under the key, one after another, and which were admitted.
async function attempts(key: string, count: number) {
  const admitted: boolean[] = [];
  for (let at = 0; at < count; at += 1) admitted.push(await limiter.admit(key, LIMIT));
  return admitted;
}

// As if the key's window had started that long ago.
const started = (key: string, secondsAgo: number) =>
  query(
    database.url(),
    `UPDATE rate_limit SET window_started_at = now() - interval '${secondsAgo} seconds'
     WHERE key = '${rateLimitKey(key)}'`,
  );

const counted = () =>
  query<{ key: string; attempts: number; at: Date }>(
    database.url(),
    "SELECT key, attempts, window_started_at AS at FROM rate_limit ORDER BY key",
  );

describe("the rate limit", () => {
  it("admits up to the limit in a window, and no more", async () => {
    expect(await attempts("one", 5)).toEqual([true, true, true, false, false]);
  });

  it("counts each key by itself", async () => {
    await attempts("one", 3);
    expect(await attempts("two", 1)).toEqual([true]);
    expect(await attempts("one", 1)).toEqual([false]);
  });

  it("stays shut until the window is over, however often it is asked", async () => {
    await attempts("one", 4);
    await started("one", 59);
    const [before] = await counted();
    expect(await attempts("one", 2)).toEqual([false, false]);
    const [after] = await counted();
    expect(after).toEqual({ ...before, attempts: 6 });
  });

  it("starts again once the window is over", async () => {
    await attempts("one", 4);
    await started("one", 61);
    expect(await attempts("one", 4)).toEqual([true, true, true, false]);
    const [{ attempts: count, at }] = await counted();
    expect(count).toBe(4);
    expect(Date.now() - at.getTime()).toBeLessThan(10_000);
  });

  it("keeps a hash of the key, never the key", async () => {
    await attempts("person@example.test", 1);
    const [{ key }] = await counted();
    expect(key).toMatch(/^[0-9a-f]{64}$/);
    expect(key).not.toBe(rateLimitKey("another@example.test"));
    expect(key).toBe(rateLimitKey("person@example.test"));
  });

  it("counts every one of many attempts made at once", async () => {
    const all = await Promise.all(Array.from({ length: 12 }, () => limiter.admit("one", LIMIT)));
    expect(all.filter(Boolean)).toHaveLength(LIMIT.max);
    expect(await counted()).toMatchObject([{ key: rateLimitKey("one"), attempts: 12 }]);
  });
});
