// The health checks: what each says, and what happens when it can't be made.
import { STALLED_AFTER_SECONDS } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createHealthChecks } from "../../src/health/checks";

function setUp() {
  const ping = vi.fn(async () => {});
  const hasQueuedFor = vi.fn<(seconds: number) => Promise<boolean>>(async () => false);
  const report = vi.fn<(error: Error) => void>();
  const database = { ping, deliveries: { hasQueuedFor } };
  return { checks: createHealthChecks({ database, report }), ping, hasQueuedFor, report };
}

describe("whether the app is up", () => {
  it.each([true, false])("is so when the database answers, with mail waiting: %s", async (mail) => {
    const { checks, hasQueuedFor, report } = setUp();
    hasQueuedFor.mockResolvedValue(mail);
    await expect(checks.isUp()).resolves.toBe(true);
    expect(report).not.toHaveBeenCalled();
  });

  it("is not so when the database doesn't, and says why", async () => {
    const { checks, ping, report } = setUp();
    const failure = new Error("no answer");
    ping.mockRejectedValue(failure);
    await expect(checks.isUp()).resolves.toBe(false);
    expect(report.mock.calls).toEqual([[failure]]);
  });
});

describe("whether messages are being sent", () => {
  it("is so when none has waited too long", async () => {
    const { checks, hasQueuedFor, report } = setUp();
    await expect(checks.isDelivering()).resolves.toBe(true);
    expect(hasQueuedFor).toHaveBeenCalledExactlyOnceWith(STALLED_AFTER_SECONDS);
    expect(report).not.toHaveBeenCalled();
  });

  it("is not so when one has, which is no error", async () => {
    const { checks, hasQueuedFor, report } = setUp();
    hasQueuedFor.mockResolvedValue(true);
    await expect(checks.isDelivering()).resolves.toBe(false);
    expect(report).not.toHaveBeenCalled();
  });

  it("is not so when it can't be asked, and says why", async () => {
    const { checks, hasQueuedFor, report } = setUp();
    const failure = new Error("no answer");
    hasQueuedFor.mockRejectedValue(failure);
    await expect(checks.isDelivering()).resolves.toBe(false);
    expect(report.mock.calls).toEqual([[failure]]);
  });
});
