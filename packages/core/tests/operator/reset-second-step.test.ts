// Taking an Admin's second step away, for whoever runs the deployment.
import { describe, expect, it } from "vitest";
import { resetSecondStep, SYSTEM_ACTOR } from "../../src";
import { inMemory, type Memory } from "../account/memory";

const EMAIL = "admin@example.test";

const reset = (memory: Memory, typed = EMAIL) => resetSecondStep(memory)(typed);

describe("resetting a second step", () => {
  it("takes it away through the provider and records it", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["admin"] });
    memory.auth.resetSecondStep.mockResolvedValueOnce(true);
    await expect(reset(memory, " Admin@Example.test ")).resolves.toEqual({ outcome: "reset" });
    expect(memory.auth.resetSecondStep).toHaveBeenCalledExactlyOnceWith(EMAIL);
    expect(memory.events).toEqual([
      {
        actorRole: SYSTEM_ACTOR,
        action: "user.second_step_reset",
        entityType: "user",
        entityId: "u1",
      },
    ]);
  });

  it("says so, and records nothing, when there was none to take away", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["admin"] });
    await expect(reset(memory)).resolves.toEqual({ outcome: "none" });
    expect(memory.events).toEqual([]);
  });

  it("says so, and asks nothing of the provider, for someone the app does not hold", async () => {
    const memory = inMemory();
    await expect(reset(memory)).resolves.toEqual({ outcome: "unknown" });
    expect(memory.auth.resetSecondStep).not.toHaveBeenCalled();
  });

  it.each(["", "not an address", "kate@exämple.test"])(
    "refuses %j, and asks nothing of the provider",
    async (typed) => {
      const memory = inMemory({ email: EMAIL, roles: ["admin"] });
      await expect(reset(memory, typed)).resolves.toEqual({ outcome: "invalid" });
      expect(memory.auth.resetSecondStep).not.toHaveBeenCalled();
    },
  );

  it("says that it was done when only the record failed", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["admin"] });
    memory.auth.resetSecondStep.mockResolvedValueOnce(true);
    const failing = { ...memory, audit: { record: async () => Promise.reject(new Error("full")) } };
    const failed = reset(failing as Memory);
    await expect(failed).rejects.toThrow("The second step was reset, but the record");
    await expect(failed).rejects.toMatchObject({ cause: new Error("full") });
  });
});
