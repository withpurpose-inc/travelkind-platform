// What every placement says about applying and fees.
import { describe, expect, it, vi } from "vitest";
import { VOLUNTEER_FEE_BLOCK, volunteerFeeNote, type Transaction } from "../../src";

const transaction = { run: (work: (context: object) => unknown) => work({}) } as Transaction;
const noteWith = (body?: string) => {
  const find = vi.fn(async (_: unknown, key: string) =>
    body === undefined ? undefined : { id: "b1", version: 1, key, body },
  );
  return { find, read: volunteerFeeNote({ transaction, content: { find } }) };
};

describe("the volunteer fee note", () => {
  it("is what has been written", async () => {
    const { find, read } = noteWith("As TravelKind wrote it.");
    await expect(read()).resolves.toBe("As TravelKind wrote it.");
    expect(find).toHaveBeenCalledWith(expect.anything(), VOLUNTEER_FEE_BLOCK.key);
  });

  it("is what a database starts with, before that is saved", async () => {
    await expect(noteWith().read()).resolves.toBe(VOLUNTEER_FEE_BLOCK.body);
  });
});
