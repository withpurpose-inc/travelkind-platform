// The Admin's second step, through the provider (docs/02, ADR-03).
import { describe, expect, it } from "vitest";
import {
  confirmSecondStep,
  passSecondStep,
  SIGN_IN_RATE_LIMITS,
  startSecondStep,
  type Role,
} from "../../src";
import { CLIENT, cookie, inMemory, NOW, type Memory } from "./memory";

const EMAIL = "admin@example.test";
const SENT = { session: "one" };
const FRESH = cookie("session", "after");
const SETUP = { setupUri: "otpauth://totp/x", backupCodes: ["one"] };
const PROOF = { kind: "backup", code: "one" } as const;
const { client, fromClient, anywhere } = SIGN_IN_RATE_LIMITS.secondStep;

function signedIn(roles: Role[] = ["admin"], secondStepSetUp = false) {
  const memory = inMemory({ email: EMAIL, roles, subject: "subject-1" });
  memory.auth.session.mockResolvedValue({
    subject: "subject-1",
    email: EMAIL,
    signedInAt: NOW,
    secondStepSetUp,
  });
  return memory;
}

describe("passing the second step", () => {
  const pass = (memory: Memory) => passSecondStep(memory)(SENT, PROOF, CLIENT);

  it("completes the sign-in the provider holds", async () => {
    const memory = inMemory();
    memory.auth.passSecondStep.mockResolvedValueOnce([FRESH]);
    await expect(pass(memory)).resolves.toEqual({ outcome: "signed-in", cookies: [FRESH] });
    expect(memory.auth.passSecondStep).toHaveBeenCalledWith(SENT, PROOF);
  });

  it("says no more than that it is refused", async () => {
    await expect(pass(inMemory())).resolves.toEqual({ outcome: "refused" });
  });

  it("is counted against the client alone: whose it is, only the provider knows", async () => {
    const memory = inMemory();
    await pass(memory);
    expect(memory.counted.map(({ limit }) => limit)).toEqual([client]);
  });

  it("is not tried once the client's count is full", async () => {
    const memory = inMemory();
    memory.refusing.push(() => true);
    await expect(pass(memory)).resolves.toEqual({ outcome: "limited" });
    expect(memory.auth.passSecondStep).not.toHaveBeenCalled();
  });
});

const STEPS = [
  {
    name: "starting to set it up",
    run: (memory: Memory) => startSecondStep(memory)(SENT, CLIENT),
    provider: (memory: Memory) => memory.auth.startSecondStep,
  },
  {
    name: "confirming it",
    run: (memory: Memory) => confirmSecondStep(memory)(SENT, "123456", CLIENT),
    provider: (memory: Memory) => memory.auth.confirmSecondStep,
  },
];

describe.each(STEPS)("$name", ({ run, provider }) => {
  it.each([
    ["nobody signed in", () => inMemory()],
    ["a Volunteer", () => signedIn(["volunteer"])],
    ["an Admin who has it set up", () => signedIn(["admin"], true)],
  ])("is denied to %s", async (_, memory) => {
    const who = memory();
    await expect(run(who)).resolves.toEqual({ outcome: "denied" });
    expect(provider(who)).not.toHaveBeenCalled();
    expect(who.counted).toEqual([]);
    expect(who.events).toEqual([]);
  });

  it("is refused when the provider refuses, and nothing is recorded", async () => {
    const memory = signedIn();
    await expect(run(memory)).resolves.toEqual({ outcome: "refused" });
    expect(memory.events).toEqual([]);
  });

  it("is counted against the client and the Admin", async () => {
    const memory = signedIn();
    await run(memory);
    expect(memory.counted.map(({ limit }) => limit)).toEqual([client, fromClient, anywhere]);
    expect(memory.counted[2].key).toContain('"u1"');
  });

  it.each(["client", "from-client", "anywhere"])(
    "is not tried when the %s count is full",
    async (kind) => {
      const memory = signedIn();
      memory.refusing.push((key) => key.includes(`"${kind}"`));
      await expect(run(memory)).resolves.toEqual({ outcome: "limited" });
      expect(provider(memory)).not.toHaveBeenCalled();
    },
  );
});

describe("an Admin setting the second step up", () => {
  it("is given what an authenticator app needs", async () => {
    const memory = signedIn();
    memory.auth.startSecondStep.mockResolvedValueOnce(SETUP);
    await expect(startSecondStep(memory)(SENT, CLIENT)).resolves.toEqual({
      outcome: "started",
      setup: SETUP,
    });
    expect(memory.events).toEqual([]);
  });

  it("has it confirmed by a code, which is recorded", async () => {
    const memory = signedIn();
    memory.auth.confirmSecondStep.mockResolvedValueOnce([FRESH]);
    await expect(confirmSecondStep(memory)(SENT, "123456", CLIENT)).resolves.toEqual({
      outcome: "confirmed",
      cookies: [FRESH],
    });
    expect(memory.auth.confirmSecondStep).toHaveBeenCalledWith(SENT, "123456");
    expect(memory.events).toStrictEqual([
      {
        actorRole: "admin",
        actorUserId: "u1",
        action: "user.second_step_set_up",
        entityType: "user",
        entityId: "u1",
      },
    ]);
  });
});

describe("the name an Admin may give with the code", () => {
  const confirming = (name?: string) => {
    const memory = signedIn();
    if (name) memory.saved.set("u1", { ...memory.saved.get("u1")!, name });
    memory.auth.confirmSecondStep.mockResolvedValueOnce([FRESH]);
    return memory;
  };
  const confirm = (memory: Memory, given: string) =>
    confirmSecondStep(memory)(SENT, "123456", CLIENT, given);
  const actions = (memory: Memory) => memory.events.map(({ action }) => action);

  it("is kept once the code is right, and recorded without the name in it", async () => {
    const memory = confirming();
    await expect(confirm(memory, "  Ada   Obi ")).resolves.toMatchObject({ outcome: "confirmed" });
    expect(memory.saved.get("u1")?.name).toBe("Ada Obi");
    expect(actions(memory)).toEqual(["user.second_step_set_up", "user.name_changed"]);
    expect(JSON.stringify(memory.events)).not.toContain("Ada");
  });

  it("is not kept when the code is wrong: it is no way past the step", async () => {
    const memory = signedIn();
    await expect(confirm(memory, "Ada Obi")).resolves.toEqual({ outcome: "refused" });
    expect(memory.saved.get("u1")?.name).toBeUndefined();
    expect(memory.events).toEqual([]);
  });

  it("is refused before the code is tried when it can't be a name", async () => {
    const memory = confirming();
    await expect(confirm(memory, "a".repeat(121))).resolves.toEqual({ outcome: "invalid-name" });
    expect(memory.auth.confirmSecondStep).not.toHaveBeenCalled();
    expect(memory.counted).toEqual([]);
  });

  it.each(["", "   "])("may be left blank: %j", async (given) => {
    const memory = confirming();
    await confirm(memory, given);
    expect(memory.saved.get("u1")?.name).toBeUndefined();
    expect(actions(memory)).toEqual(["user.second_step_set_up"]);
  });

  it("never replaces a name they have", async () => {
    const memory = confirming("Kept Name");
    await confirm(memory, "Another");
    expect(memory.saved.get("u1")?.name).toBe("Kept Name");
    expect(actions(memory)).toEqual(["user.second_step_set_up"]);
  });
});
