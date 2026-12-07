// Moving an account to another email address.
import { describe, expect, it } from "vitest";
import {
  askForNewAddressCode,
  confirmNewAddress,
  RECENT_SIGN_IN_SECONDS,
  SIGN_IN_RATE_LIMITS,
  StaleWriteError,
  type Role,
} from "../../src";
import { CLIENT, CODE, inMemory, NEW_SESSION, NOW, type Memory } from "./memory";

const OLD = "old@example.test";
const NEW = "new@example.test";
const SENT = { session: "one" };

function signedIn(roles: Role[] = ["volunteer"], secondsAgo = 60) {
  const memory = inMemory(
    { email: OLD, roles, subject: "subject-1" },
    { email: "taken@example.test", roles: ["volunteer"], subject: "subject-2" },
  );
  memory.auth.session.mockResolvedValue({
    subject: "subject-1",
    email: OLD,
    signedInAt: new Date(NOW.getTime() - secondsAgo * 1000),
    secondStepSetUp: roles.includes("admin"),
  });
  return memory;
}

const ask = (memory: Memory, email = NEW) => askForNewAddressCode(memory)(SENT, email, CLIENT);
const confirm = (memory: Memory, form = { email: NEW, code: CODE }) =>
  confirmNewAddress(memory)(SENT, form, CLIENT);

const nothingChanged = (memory: Memory) => {
  expect(memory.saved.get("u1")).toMatchObject({ email: OLD, version: 1 });
  expect(memory.events).toEqual([]);
  expect(memory.messages).toEqual([]);
  expect(memory.onMessageQueued).not.toHaveBeenCalled();
};

const STEPS = [
  { name: "asking for the code", run: (memory: Memory) => ask(memory), counts: "codeRequest" },
  { name: "confirming it", run: (memory: Memory) => confirm(memory), counts: "codeCheck" },
] as const;

describe.each(STEPS)("$name", ({ run, counts }) => {
  it.each([
    ["nobody signed in", () => inMemory()],
    ["someone with no role", () => signedIn([])],
  ])("is denied to %s", async (_, memory) => {
    const who = memory();
    await expect(run(who)).resolves.toEqual({ outcome: "denied" });
    expect(who.counted).toEqual([]);
    expect(who.auth.newAddressCode).not.toHaveBeenCalled();
    expect(who.auth.changeAddress).not.toHaveBeenCalled();
  });

  it("needs a sign-in made lately", async () => {
    const memory = signedIn(["volunteer"], RECENT_SIGN_IN_SECONDS + 1);
    await expect(run(memory)).resolves.toEqual({ outcome: "sign-in-again" });
    expect(memory.counted).toEqual([]);
    nothingChanged(memory);
    const lately = signedIn(["volunteer"], RECENT_SIGN_IN_SECONDS);
    await expect(run(lately)).resolves.not.toMatchObject({ outcome: "sign-in-again" });
  });

  it("is counted against the client and the new address, and stops when full", async () => {
    const memory = signedIn();
    await run(memory);
    const limits = SIGN_IN_RATE_LIMITS[counts];
    expect(memory.counted.map(({ limit }) => limit)).toEqual([
      limits.client,
      limits.fromClient,
      limits.anywhere,
    ]);
    expect(memory.counted[2].key).toContain(NEW);
    const full = signedIn();
    full.refusing.push((key) => key.includes('"client"'));
    await expect(run(full)).resolves.toEqual({ outcome: "limited" });
    nothingChanged(full);
  });
});

describe("asking for the code to a new address", () => {
  it("sends it there, as a message that carries a secret", async () => {
    const memory = signedIn(["host_member"]);
    await expect(ask(memory, " New@Example.test ")).resolves.toEqual({ outcome: "sent" });
    expect(memory.auth.newAddressCode).toHaveBeenCalledWith(SENT, NEW);
    expect(memory.messages).toMatchObject([
      {
        eventType: "account.new_email_code",
        recipientEmail: NEW,
        recipientUserId: "u1",
        role: "host_member",
        data: {},
      },
    ]);
    expect(JSON.stringify(memory.messages)).not.toContain(CODE);
    expect(memory.jobs.enqueue).toHaveBeenCalledWith(
      expect.anything(),
      "email.auth",
      expect.objectContaining({ secret: { code: CODE } }),
    );
    expect(memory.onMessageQueued).toHaveBeenCalledOnce();
  });

  it("answers the same for an address someone has, and sends nothing", async () => {
    const memory = signedIn();
    await expect(ask(memory, "taken@example.test")).resolves.toEqual({ outcome: "sent" });
    expect(memory.auth.newAddressCode).not.toHaveBeenCalled();
    nothingChanged(memory);
  });

  it("sends nothing when the provider gives no code", async () => {
    const memory = signedIn();
    memory.auth.newAddressCode.mockResolvedValueOnce(undefined);
    await expect(ask(memory)).resolves.toEqual({ outcome: "sent" });
    nothingChanged(memory);
  });

  it.each([
    ["not an address", "invalid"],
    [OLD, "same"],
    [OLD.toUpperCase(), "same"],
  ])("takes nothing for %s", async (email, outcome) => {
    const memory = signedIn();
    await expect(ask(memory, email)).resolves.toEqual({ outcome });
    expect(memory.counted).toEqual([]);
    nothingChanged(memory);
  });
});

describe("confirming a new address", () => {
  it("moves the account, records it without either address and tells the old one", async () => {
    const memory = signedIn(["admin"]);
    const spaced = { email: " NEW@example.test", code: " 123 456 " };
    await expect(confirm(memory, spaced)).resolves.toEqual({
      outcome: "changed",
      cookies: [NEW_SESSION],
    });
    expect(memory.auth.changeAddress).toHaveBeenCalledWith(SENT, NEW, CODE);
    expect(memory.saved.get("u1")).toMatchObject({ email: NEW });
    expect(memory.events).toStrictEqual([
      {
        actorRole: "admin",
        actorUserId: "u1",
        action: "user.email_changed",
        entityType: "user",
        entityId: "u1",
      },
    ]);
    expect(memory.messages).toMatchObject([
      {
        eventType: "account.email_changed",
        recipientEmail: OLD,
        role: "admin",
        purpose: "information",
        data: {},
      },
    ]);
    expect(memory.onMessageQueued).toHaveBeenCalledOnce();
  });

  it("changes nothing on a code the provider turns down", async () => {
    const memory = signedIn();
    await expect(confirm(memory, { email: NEW, code: "000000" })).resolves.toEqual({
      outcome: "refused",
    });
    nothingChanged(memory);
  });

  it("never asks the provider for an address someone has", async () => {
    const memory = signedIn();
    const form = { email: "taken@example.test", code: CODE };
    await expect(confirm(memory, form)).resolves.toEqual({ outcome: "refused" });
    expect(memory.auth.changeAddress).not.toHaveBeenCalled();
    nothingChanged(memory);
  });

  it("is refused when the account changed meanwhile, before the provider is asked", async () => {
    const memory = signedIn();
    memory.users.setEmail = async () => {
      throw new StaleWriteError();
    };
    await expect(confirm(memory)).resolves.toEqual({ outcome: "refused" });
    expect(memory.auth.changeAddress).not.toHaveBeenCalled();
  });

  it("passes any other failure on", async () => {
    const memory = signedIn();
    memory.auth.changeAddress.mockRejectedValueOnce(new Error("the provider is away"));
    await expect(confirm(memory)).rejects.toThrow("the provider is away");
    expect(memory.saved.get("u1")).toMatchObject({ email: OLD });
  });

  it.each([
    [{ email: "nonsense", code: CODE }],
    [{ email: NEW, code: "12345" }],
    [{ email: NEW, code: "abcdef" }],
  ])("tries nothing for %o", async (form) => {
    const memory = signedIn();
    await expect(confirm(memory, form)).resolves.toEqual({ outcome: "refused" });
    expect(memory.counted).toEqual([]);
    expect(memory.auth.changeAddress).not.toHaveBeenCalled();
  });
});
