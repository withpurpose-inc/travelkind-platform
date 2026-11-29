// Giving a message up once its attempts have run out.
import { describe, expect, it } from "vitest";
import { failNotification } from "../../src";
import { inMemory } from "./memory";

describe("giving a message up", () => {
  it("marks a queued one as failed, and says so", async () => {
    const memory = inMemory();
    memory.put("one");
    await expect(failNotification(memory, "one")).resolves.toBe(true);
    expect(memory.saved.get("one")?.delivery).toEqual({ status: "failed" });
  });

  it.each(["sent", "failed", "suppressed"] as const)("leaves a %s one alone", async (status) => {
    const memory = inMemory();
    memory.put("one", { status });
    await expect(failNotification(memory, "one")).resolves.toBe(false);
    expect(memory.saved.get("one")?.version).toBe(1);
  });

  it("does nothing for a message that is not there", async () => {
    await expect(failNotification(inMemory(), "gone")).resolves.toBe(false);
  });
});
