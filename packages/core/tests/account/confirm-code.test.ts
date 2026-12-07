// Signing in with the code that was sent, which also completes a registration
// (docs/02, ADR-03).
import { describe, expect, it } from "vitest";
import { confirmCode, SIGN_IN_RATE_LIMITS, type CodeForm } from "../../src";
import { CLIENT, CODE, cookie, DROPPED, inMemory, NEW_SESSION, NOW, type Memory } from "./memory";

const EMAIL = "person@example.test";
const SENT = { session: "old" };
const SIGNING_IN: CodeForm = { email: EMAIL, code: CODE };
const REGISTERING: CodeForm = { ...SIGNING_IN, role: "host_member" };

const confirm = (memory: Memory, form: CodeForm = REGISTERING) =>
  confirmCode(memory)(form, SENT, CLIENT);

const SIGNED_IN = { outcome: "signed-in", cookies: [DROPPED, NEW_SESSION] };
const REFUSED = { outcome: "refused" };

describe("a right code, completing a registration", () => {
  it("saves the person, linked and verified, with the role they chose", async () => {
    const memory = inMemory();
    await expect(confirm(memory)).resolves.toEqual(SIGNED_IN);
    expect([...memory.saved.values()]).toEqual([
      { id: "u1", version: 2, createdAt: NOW, email: EMAIL, emailVerifiedAt: NOW },
    ]);
    expect(memory.roles.get("u1")).toEqual(["host_member"]);
    expect([...memory.links]).toEqual([["subject-1", "u1"]]);
  });

  it("records that the person was made, and given the role", async () => {
    const memory = inMemory();
    await confirm(memory);
    const about = { actorRole: "host_member", actorUserId: "u1", entityType: "user" };
    expect(memory.events).toStrictEqual([
      { ...about, action: "user.created", entityId: "u1" },
      { ...about, action: "user.role_granted", entityId: "u1", after: { role: "host_member" } },
    ]);
  });

  it("signs out whoever the browser was signed in as, keeping the new cookies last", async () => {
    const memory = inMemory();
    await confirm(memory);
    expect(memory.auth.signOut).toHaveBeenCalledExactlyOnceWith(SENT);
  });

  it("gives a role to someone saved without one", async () => {
    const memory = inMemory({ email: EMAIL, verified: false });
    await confirm(memory);
    expect(memory.roles.get("u1")).toEqual(["host_member"]);
    expect(memory.events.map(({ action }) => action)).toEqual(["user.role_granted"]);
  });

  it("adds no role to someone who holds one", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["volunteer"], subject: "subject-1" });
    await expect(confirm(memory)).resolves.toEqual(SIGNED_IN);
    expect(memory.roles.get("u1")).toEqual(["volunteer"]);
    expect(memory.events).toEqual([]);
  });

  it("takes the user saved for the address meanwhile, as their own", async () => {
    const memory = inMemory();
    const { add } = memory.users;
    memory.users.add = async (context, draft) => {
      await add(context, draft);
      return undefined;
    };
    await expect(confirm(memory)).resolves.toEqual(SIGNED_IN);
    expect(memory.saved.size).toBe(1);
    expect(memory.events.map(({ action }) => action)).toEqual(["user.role_granted"]);
  });
});

describe("a right code, signing in", () => {
  it("links and verifies someone saved by another way, and records nothing", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["admin"], verified: false });
    memory.accounts.set(EMAIL, "subject-9");
    await expect(confirm(memory, SIGNING_IN)).resolves.toEqual(SIGNED_IN);
    expect([...memory.links]).toEqual([["subject-9", "u1"]]);
    expect(memory.saved.get("u1")?.emailVerifiedAt).toEqual(NOW);
    expect(memory.events).toEqual([]);
  });

  const known = () => inMemory({ email: EMAIL, roles: ["volunteer"], subject: "subject-1" });

  it("takes the code as pasted, with spaces", async () => {
    const memory = known();
    const spaced = ` ${CODE.slice(0, 3)} ${CODE.slice(3)}\n`;
    await expect(confirm(memory, { ...SIGNING_IN, code: spaced })).resolves.toEqual(SIGNED_IN);
    expect(memory.auth.signIn).toHaveBeenCalledWith(EMAIL, CODE);
  });

  it("takes the address in any capitals", async () => {
    const memory = known();
    await confirm(memory, { ...SIGNING_IN, email: " Person@EXAMPLE.test" });
    expect(memory.auth.signIn).toHaveBeenCalledWith(EMAIL, CODE);
  });

  it("passes on that the second step is needed", async () => {
    const memory = known();
    const waiting = cookie("second", "waiting");
    memory.auth.signIn.mockResolvedValueOnce({ outcome: "second-step-needed", cookies: [waiting] });
    await expect(confirm(memory, SIGNING_IN)).resolves.toEqual({
      outcome: "second-step-needed",
      cookies: [DROPPED, waiting],
    });
  });
});

describe("a code that is refused", () => {
  const untouched = (memory: Memory) => {
    expect(memory.saved.size).toBe(0);
    expect(memory.events).toEqual([]);
    expect(memory.auth.signOut).not.toHaveBeenCalled();
  };

  it("saves nobody, and leaves the browser signed in as it was", async () => {
    const memory = inMemory();
    await expect(confirm(memory, { ...REGISTERING, code: "000000" })).resolves.toEqual(REFUSED);
    untouched(memory);
  });

  it.each([
    ["too short", { code: "12345" }],
    ["too long", { code: "1234567" }],
    ["not digits", { code: "12345a" }],
    ["empty", { code: "" }],
    ["for no address", { email: "person" }],
    ["with a role nobody may choose", { role: "admin" }],
    ["with an empty role", { role: "" }],
  ])("is never tried when %s", async (_, change) => {
    const memory = inMemory();
    await expect(confirm(memory, { ...REGISTERING, ...change })).resolves.toEqual(REFUSED);
    expect(memory.auth.signIn).not.toHaveBeenCalled();
    expect(memory.counted).toEqual([]);
    untouched(memory);
  });

  it.each([
    ["an address the app doesn't know", []],
    ["someone with no role", [{ email: EMAIL }]],
  ])("is never tried to sign in %s", async (_, people) => {
    const memory = inMemory(...people);
    await expect(confirm(memory, SIGNING_IN)).resolves.toEqual(REFUSED);
    expect(memory.auth.signIn).not.toHaveBeenCalled();
  });

  it.each(["client", "from-client", "anywhere"])(
    "is not tried when the %s count is full",
    async (kind) => {
      const memory = inMemory();
      memory.refusing.push((key) => key.includes(`"${kind}"`));
      await expect(confirm(memory)).resolves.toEqual({ outcome: "limited" });
      expect(memory.auth.signIn).not.toHaveBeenCalled();
      untouched(memory);
    },
  );

  it("counts against the limits on checking, not on asking", async () => {
    const memory = inMemory();
    await confirm(memory);
    const { client, fromClient, anywhere } = SIGN_IN_RATE_LIMITS.codeCheck;
    expect(memory.counted.map(({ limit }) => limit)).toEqual([client, fromClient, anywhere]);
    expect(memory.counted.every(({ key }) => key.includes('"codeCheck"'))).toBe(true);
  });
});

describe("an account linked to a user who has another address now", () => {
  const moved = () => {
    const memory = inMemory({ email: "new@example.test", roles: ["admin"] });
    memory.links.set("subject-1", "u1");
    memory.accounts.set(EMAIL, "subject-1");
    return memory;
  };

  it.each([
    ["registering", REGISTERING],
    ["signing in", SIGNING_IN],
  ])("gives no way to them by the old one: %s", async (_, form) => {
    const memory = moved();
    await expect(confirm(memory, form)).resolves.toEqual(REFUSED);
    expect(memory.saved.size).toBe(1);
    expect(memory.roles.get("u1")).toEqual(["admin"]);
    expect(memory.events).toEqual([]);
    expect(memory.auth.signOut).not.toHaveBeenCalled();
  });
});
