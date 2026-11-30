// Who may start a run through the trigger, and how often.
import type { RateLimiter } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { createJobTrigger, TRIGGER_LIMIT } from "../../src/jobs/trigger-access";

const SECRET = "a-secret-of-thirty-two-characters";

function setUp({ admitted = true } = {}) {
  const admit = vi.fn<RateLimiter["admit"]>(async () => admitted);
  const run = vi.fn(async () => {});
  const trigger = createJobTrigger({ limiter: { admit }, trigger: { secret: SECRET, run } });
  return { trigger, admit, run };
}

describe("the job trigger", () => {
  it("runs for a caller who gives the secret, within the limit", async () => {
    const { trigger, admit, run } = setUp();
    await expect(trigger(`Bearer ${SECRET}`)).resolves.toBe("ran");
    expect(run).toHaveBeenCalledOnce();
    expect(admit).toHaveBeenCalledExactlyOnceWith("jobs.trigger", TRIGGER_LIMIT);
  });

  it("allows ten runs a minute", () => {
    expect(TRIGGER_LIMIT).toEqual({ max: 10, windowSeconds: 60 });
  });

  it.each([
    ["nothing", null],
    ["an empty header", ""],
    ["the secret alone", SECRET],
    ["another scheme", `Basic ${SECRET}`],
    ["the scheme in lower case", `bearer ${SECRET}`],
    ["a wrong secret", "Bearer wrong"],
    ["part of the secret", `Bearer ${SECRET.slice(0, -1)}`],
    ["more than the secret", `Bearer ${SECRET}x`],
    ["the secret twice", `Bearer ${SECRET} ${SECRET}`],
  ])("refuses %s, without counting it or running", async (_, authorization) => {
    const { trigger, admit, run } = setUp();
    await expect(trigger(authorization)).resolves.toBe("refused");
    expect(admit).not.toHaveBeenCalled();
    expect(run).not.toHaveBeenCalled();
  });

  it("does not run beyond the limit", async () => {
    const { trigger, run } = setUp({ admitted: false });
    await expect(trigger(`Bearer ${SECRET}`)).resolves.toBe("limited");
    expect(run).not.toHaveBeenCalled();
  });

  it.each([null, "Bearer ", "Bearer undefined", `Bearer ${SECRET}`])(
    "is absent where there is no trigger, whatever is given: %j",
    async (authorization) => {
      const admit = vi.fn<RateLimiter["admit"]>(async () => true);
      const absent = createJobTrigger({ limiter: { admit } });
      await expect(absent(authorization)).resolves.toBe("absent");
      expect(admit).not.toHaveBeenCalled();
    },
  );

  it("passes on a run that fails", async () => {
    const { trigger, run } = setUp();
    run.mockRejectedValue(new Error("no database"));
    await expect(trigger(`Bearer ${SECRET}`)).rejects.toThrow("no database");
  });
});
