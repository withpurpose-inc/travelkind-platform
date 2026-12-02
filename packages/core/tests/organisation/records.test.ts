// What a Host is shown of the signing.
import { describe, expect, it } from "vitest";
import { signingRecords } from "../../src";
import { HOST, inMemory, organisation, VOLUNTEER } from "./memory";
import { agreementsMemory, conditionsMemory, version } from "./signing-memory";

function setUp(held = [organisation()]) {
  const memory = inMemory(...held);
  const { conditions } = conditionsMemory(version());
  const { agreements, signed } = agreementsMemory();
  signed.push({
    organisationId: organisation().id,
    conditionsVersionId: "c1",
    signatoryName: "A. Person",
    signedByUserId: HOST.userId,
    details: {},
    detailsFormVersion: 1,
  });
  return signingRecords({ ...memory, agreements, conditions });
}

describe("what a Host is shown of the signing", () => {
  it("is their organisation's signature, and the version to sign", async () => {
    const records = setUp();
    await expect(records.signature(HOST)).resolves.toMatchObject({ signatoryName: "A. Person" });
    await expect(records.toSign(HOST)).resolves.toMatchObject({ id: "c1" });
  });

  it.each([
    ["nobody", undefined],
    ["someone who is not a Host", VOLUNTEER],
    ["a member who no longer holds the role", { ...HOST, roles: ["volunteer" as const] }],
  ])("is nothing for %s", async (_, who) => {
    const records = setUp();
    await expect(records.signature(who)).resolves.toBeUndefined();
    await expect(records.toSign(who)).resolves.toBeUndefined();
  });

  it("is nothing for a Host with no organisation", async () => {
    const records = setUp([]);
    await expect(records.signature(HOST)).resolves.toBeUndefined();
    await expect(records.toSign(HOST)).resolves.toBeUndefined();
  });
});
