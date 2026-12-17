// The jobs a change saved are run soon, and only when it was made.
import { describe, expect, it, vi } from "vitest";
import { announcing } from "../../src/config/announcing";

type Done = Readonly<{ outcome: "made" | "refused" }>;

const setUp = () => {
  const onJobQueued = vi.fn();
  const useCase = vi.fn(async (outcome: Done["outcome"]): Promise<Done> => ({ outcome }));
  return { onJobQueued, useCase, done: announcing(onJobQueued)("made", useCase) };
};

describe("announcing a change", () => {
  it("passes on what was asked and answered, and says that a job is saved", async () => {
    const { onJobQueued, useCase, done } = setUp();
    await expect(done("made")).resolves.toEqual({ outcome: "made" });
    expect(useCase).toHaveBeenCalledWith("made");
    expect(onJobQueued).toHaveBeenCalledOnce();
  });

  it("says nothing when the change was not made", async () => {
    const { onJobQueued, done } = setUp();
    await expect(done("refused")).resolves.toEqual({ outcome: "refused" });
    expect(onJobQueued).not.toHaveBeenCalled();
  });
});
