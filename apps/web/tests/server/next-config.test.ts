// What the app's build settings must keep in step with what core allows.
import { MAX_MEDIA_BYTES } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import config from "../../next.config";

const MEGABYTE = 1024 * 1024;

describe("the size a Server Action takes", () => {
  it("holds the largest image and the rest of its form, and no more than a few megabytes beyond", () => {
    const limit = config.experimental?.serverActions?.bodySizeLimit;
    expect(typeof limit).toBe("string");
    const megabytes = Number.parseInt(String(limit), 10);
    expect(String(limit)).toMatch(/^\d+mb$/);
    expect(megabytes * MEGABYTE).toBeGreaterThan(MAX_MEDIA_BYTES);
    expect(megabytes * MEGABYTE - MAX_MEDIA_BYTES).toBeLessThanOrEqual(2 * MEGABYTE);
  });
});
