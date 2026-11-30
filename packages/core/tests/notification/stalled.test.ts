// When delivery counts as stalled.
import { describe, expect, it, vi } from "vitest";
import { isDeliveryStalled, STALLED_AFTER_SECONDS } from "../../src";

describe("stalled delivery", () => {
  it("is a message still queued after a quarter of an hour", () => {
    expect(STALLED_AFTER_SECONDS).toBe(15 * 60);
  });

  it.each([true, false])("is what the saved messages say: %s", async (found) => {
    const hasQueuedFor = vi.fn(async () => found);
    await expect(isDeliveryStalled({ hasQueuedFor })).resolves.toBe(found);
    expect(hasQueuedFor).toHaveBeenCalledExactlyOnceWith(STALLED_AFTER_SECONDS);
  });
});
