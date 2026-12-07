// What a signed-in person does to keep their account safe.
import { describe, expect, it } from "vitest";
import {
  newBackupCodes,
  replaceSecondStep,
  SIGN_IN_RATE_LIMITS,
  signOutElsewhere,
  type Role,
} from "../../src";
import { CLIENT, inMemory, signedInPerson, type Memory } from "./memory";

const EMAIL = "person@example.test";
const SENT = { session: "one" };

const signedIn = (roles: Role[], secondStepSetUp = roles.includes("admin")) =>
  signedInPerson(EMAIL, roles, secondStepSetUp);

const recorded = (action: string, actorRole: Role) => ({
  actorRole,
  actorUserId: "u1",
  action,
  entityType: "user",
  entityId: "u1",
});

describe("signing other devices out", () => {
  it("is done for anyone signed in with a role, and recorded", async () => {
    const memory = signedIn(["volunteer"]);
    await expect(signOutElsewhere(memory)(SENT)).resolves.toEqual({ outcome: "done" });
    expect(memory.auth.endOtherSessions).toHaveBeenCalledExactlyOnceWith(SENT);
    expect(memory.events).toStrictEqual([recorded("user.other_sessions_ended", "volunteer")]);
  });

  it.each([
    ["nobody signed in", () => inMemory()],
    ["someone with no role", () => signedIn([])],
    ["an Admin who owes a second step", () => signedIn(["admin"], false)],
  ])("is denied to %s", async (_, who) => {
    const memory = who();
    await expect(signOutElsewhere(memory)(SENT)).resolves.toEqual({ outcome: "denied" });
    expect(memory.auth.endOtherSessions).not.toHaveBeenCalled();
    expect(memory.events).toEqual([]);
  });

  it("records nothing when the provider has no sign-in to keep", async () => {
    const memory = signedIn(["volunteer"]);
    memory.auth.endOtherSessions.mockResolvedValueOnce(false);
    await expect(signOutElsewhere(memory)(SENT)).resolves.toEqual({ outcome: "denied" });
    expect(memory.events).toEqual([]);
  });
});

const CHANGES = [
  {
    name: "new backup codes",
    run: (memory: Memory, code: string) => newBackupCodes(memory)(SENT, code, CLIENT),
    provider: (memory: Memory) => memory.auth.renewBackupCodes,
    allow: (memory: Memory) => memory.auth.renewBackupCodes.mockResolvedValueOnce(["a-1"]),
    done: ["a-1"],
    action: "user.backup_codes_renewed",
  },
  {
    name: "replacing the second step",
    run: (memory: Memory, code: string) => replaceSecondStep(memory)(SENT, code, CLIENT),
    provider: (memory: Memory) => memory.auth.removeSecondStep,
    allow: (memory: Memory) => memory.auth.removeSecondStep.mockResolvedValueOnce(true),
    done: true,
    action: "user.second_step_removed",
  },
];

describe.each(CHANGES)("$name", ({ run, provider, allow, done, action }) => {
  it.each([
    [" 123 456 ", { kind: "authenticator", code: "123456" }],
    [" abcde-12345 ", { kind: "backup", code: "abcde-12345" }],
  ])("takes the proof typed as %j, and records the change", async (typed, proof) => {
    const memory = signedIn(["admin"]);
    allow(memory);
    await expect(run(memory, typed)).resolves.toEqual({ outcome: "done", done });
    expect(provider(memory)).toHaveBeenCalledExactlyOnceWith(SENT, proof);
    expect(memory.events).toStrictEqual([recorded(action, "admin")]);
  });

  it("changes nothing on a wrong proof", async () => {
    const memory = signedIn(["admin"]);
    await expect(run(memory, "000000")).resolves.toEqual({ outcome: "refused" });
    expect(memory.events).toEqual([]);
  });

  it.each([
    ["nobody signed in", () => inMemory()],
    ["a Volunteer", () => signedIn(["volunteer"])],
    ["an Admin who owes a second step", () => signedIn(["admin"], false)],
  ])("is denied to %s", async (_, who) => {
    const memory = who();
    await expect(run(memory, "123456")).resolves.toEqual({ outcome: "denied" });
    expect(provider(memory)).not.toHaveBeenCalled();
    expect(memory.counted).toEqual([]);
  });

  it("is counted as a try at the second step, and stops when the count is full", async () => {
    const memory = signedIn(["admin"]);
    await run(memory, "000000");
    const { client, fromClient, anywhere } = SIGN_IN_RATE_LIMITS.secondStep;
    expect(memory.counted.map(({ limit }) => limit)).toEqual([client, fromClient, anywhere]);
    const full = signedIn(["admin"]);
    full.refusing.push((key) => key.includes('"anywhere"'));
    await expect(run(full, "123456")).resolves.toEqual({ outcome: "limited" });
    expect(provider(full)).not.toHaveBeenCalled();
  });
});
