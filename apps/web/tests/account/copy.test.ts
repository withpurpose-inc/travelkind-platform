// The wording that states a number keeps to the rule that sets it.
import { SIGN_IN_CODE, SIGN_IN_RATE_LIMITS } from "@travelkind/core";
import { afterEach, describe, expect, it, vi } from "vitest";
import { accountCopy } from "@/features/account/copy";

const HOUR = 3600;

// The wording as it would be with another length of wait.
async function copyWithWait(windowSeconds: number) {
  vi.resetModules();
  vi.doMock("@travelkind/core", () => ({
    SIGN_IN_CODE,
    SIGN_IN_RATE_LIMITS: { codeRequest: { fromClient: { windowSeconds } } },
  }));
  return (await import("@/features/account/copy")).accountCopy;
}

afterEach(() => vi.doUnmock("@travelkind/core"));

describe("the account wording", () => {
  it("says how long a code works, and how many digits it has", () => {
    expect(accountCopy.code.sentTo("a@example.test")).toContain(
      `a@example.test, it is on its way. It works for ${SIGN_IN_CODE.validSeconds / 60} minutes.`,
    );
    expect(accountCopy.code.label).toBe(`${SIGN_IN_CODE.digits}-digit code`);
  });

  it("says how long to wait after too many tries", () => {
    expect(SIGN_IN_RATE_LIMITS.codeRequest.fromClient.windowSeconds).toBe(HOUR);
    expect(accountCopy.errors.limited).toContain("Wait an hour,");
  });

  it("marks what the wireframe doesn't say as a placeholder", () => {
    const { code, errors, signedIn, stale } = accountCopy;
    const added = [
      ...[code.sentTo("a@example.test"), code.sentAgain, code.noCode, code.none],
      ...Object.values(errors),
      ...[signedIn.title, signedIn.next, signedIn.setUp, accountCopy.secondStep.body],
      ...[stale.title, stale.body],
    ];
    expect(added.filter((words) => !/^\[.*\]$/.test(words))).toEqual([]);
  });

  it("counts the hours when the wait is longer", async () => {
    const { errors } = await copyWithWait(2 * HOUR);
    expect(errors.limited).toContain("Wait 2 hours,");
  });
});
