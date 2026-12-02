// Signing the Host conditions (docs/03 §1).
import { describe, expect, it } from "vitest";
import { signConditions, type Organisation, type Signing } from "../../src";
import { COMPLETE, FORM, HOST, inMemory, organisation, VOLUNTEER } from "./memory";
import { agreementsMemory, conditionsMemory, version } from "./signing-memory";

const SIGNING: Signing = {
  conditionsVersionId: "c1",
  signatoryName: " A. Person ",
  acknowledged: true,
};
const LINK = "https://app.example.test/host";
const READY = organisation({ status: "ready_to_sign", details: COMPLETE, version: 4 });

function setUp(held: Organisation[] = [READY], conditionsHeld = [version()]) {
  const memory = inMemory(...held);
  const { conditions, versions } = conditionsMemory(...conditionsHeld);
  const { agreements, signed } = agreementsMemory();
  const told: unknown[][] = [];
  const onSigned = async (...given: unknown[]) => void told.push(given.slice(1));
  const sign = signConditions({ ...memory, form: FORM, conditions, agreements, onSigned });
  return { ...memory, sign, versions, signed, told };
}

describe("signing the conditions", () => {
  it("writes the signature, makes the organisation active, records both, and tells", async () => {
    const { sign, saved, signed, events, told } = setUp();
    const result = await sign(HOST, SIGNING, LINK);
    const [now] = saved.values();
    expect(result).toEqual({ outcome: "signed", organisation: now });
    expect(now).toMatchObject({ status: "active", version: 5 });
    expect(now.activatedAt).toBeInstanceOf(Date);
    expect(signed).toEqual([
      {
        organisationId: READY.id,
        conditionsVersionId: "c1",
        signatoryName: "A. Person",
        signedByUserId: HOST.userId,
        details: COMPLETE,
        detailsFormVersion: FORM.version,
      },
    ]);
    expect(events.map(({ action }) => action)).toEqual([
      "organisation.status_changed",
      "host_agreement.signed",
    ]);
    expect(told).toEqual([[HOST, now, LINK]]);
  });

  it("takes the person's lock first, and tells nobody without a link", async () => {
    const { sign, calls, told } = setUp();
    await sign(HOST, SIGNING);
    expect(calls.slice(0, 2)).toEqual(["lock host", "of host"]);
    expect(told).toEqual([]);
  });

  it("is a no-op the second time", async () => {
    const { sign, signed, events } = setUp();
    await sign(HOST, SIGNING, LINK);
    const before = events.length;
    await expect(sign(HOST, SIGNING, LINK)).resolves.toEqual({ outcome: "already_active" });
    expect(signed).toHaveLength(1);
    expect(events).toHaveLength(before);
  });

  it("is a no-op when this version was signed already, though the status says not", async () => {
    const memory = setUp();
    memory.signed.push({
      organisationId: READY.id,
      conditionsVersionId: "c1",
      signatoryName: "Before",
      signedByUserId: HOST.userId,
      details: COMPLETE,
      detailsFormVersion: FORM.version,
    });
    await expect(memory.sign(HOST, SIGNING, LINK)).resolves.toEqual({ outcome: "already_active" });
    expect(memory.signed).toHaveLength(1);
    expect([...memory.saved.values()][0].status).toBe("ready_to_sign");
    expect(memory.told).toEqual([]);
  });

  it("is refused when the answers are not complete under the form as it is", async () => {
    const { sign, saved, signed } = setUp([
      organisation({ status: "ready_to_sign", details: {}, version: 4 }),
    ]);
    const result = await sign(HOST, SIGNING, LINK);
    expect(result).toMatchObject({
      outcome: "incomplete",
      findings: expect.arrayContaining([expect.objectContaining({ problem: "required" })]),
    });
    expect([...saved.values()][0].status).toBe("ready_to_sign");
    expect(signed).toEqual([]);
  });

  it("is refused for a draft, whatever its answers", async () => {
    const { sign } = setUp([organisation({ status: "draft", details: COMPLETE })]);
    await expect(sign(HOST, SIGNING)).resolves.toMatchObject({ outcome: "incomplete" });
  });

  it("is refused when there are no conditions, or the one shown is not the current", async () => {
    await expect(
      setUp([READY], [version({ isCurrent: false })]).sign(HOST, SIGNING),
    ).resolves.toEqual({
      outcome: "no_conditions",
    });
    const { sign, signed } = setUp([READY], [version({ id: "c2", isCurrent: true })]);
    await expect(sign(HOST, SIGNING)).resolves.toEqual({ outcome: "not_current" });
    expect(signed).toEqual([]);
  });

  it.each([
    ["no name", { signatoryName: "  " }, "signatory"],
    ["no tick", { acknowledged: false }, "acknowledged"],
  ])("is refused with %s", async (_, changes, field) => {
    const { sign, signed } = setUp();
    await expect(sign(HOST, { ...SIGNING, ...changes })).resolves.toEqual({
      outcome: "invalid",
      field,
    });
    expect(signed).toEqual([]);
  });

  it.each([
    ["nobody", undefined, [READY]],
    ["a Volunteer", VOLUNTEER, [READY]],
    ["a Host with no organisation", HOST, []],
  ])("is refused to %s", async (_, who, held) => {
    const { sign, signed } = setUp(held);
    await expect(sign(who, SIGNING)).resolves.toEqual({ outcome: "denied" });
    expect(signed).toEqual([]);
  });

  it("lets a failure that is no stale write through", async () => {
    const memory = setUp();
    const failing = {
      ...memory.organisations,
      activate: async () => {
        throw new Error("the database is gone");
      },
    };
    const { conditions } = conditionsMemory(version());
    const { agreements } = agreementsMemory();
    const sign = signConditions({
      ...memory,
      organisations: failing,
      form: FORM,
      conditions,
      agreements,
    });
    await expect(sign(HOST, SIGNING)).rejects.toThrow("the database is gone");
  });

  it("is stale when the organisation changed meanwhile", async () => {
    const memory = setUp();
    const raced = {
      ...memory.organisations,
      activate: async () => {
        throw new (await import("../../src")).StaleWriteError();
      },
    };
    const { conditions } = conditionsMemory(version());
    const { agreements } = agreementsMemory();
    const sign = signConditions({
      ...memory,
      organisations: raced,
      form: FORM,
      conditions,
      agreements,
    });
    await expect(sign(HOST, SIGNING)).resolves.toEqual({ outcome: "stale" });
  });
});
