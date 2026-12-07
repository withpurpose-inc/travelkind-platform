// Who a request is from (docs/02, ADR-03).
import { describe, expect, it } from "vitest";
import {
  currentSession,
  signInSeconds,
  signOut,
  StaleWriteError,
  type ProviderSession,
  type Role,
} from "../../src";
import { DROPPED, inMemory, NOW, type Memory } from "./memory";

const EMAIL = "person@example.test";
const SENT = { session: "one" };
const SIGNED_OUT = { status: "signed-out", cookies: [DROPPED] };

const ago = (seconds: number) => new Date(NOW.getTime() - seconds * 1000);

const opened = (changes: Partial<ProviderSession> = {}): ProviderSession => ({
  subject: "subject-1",
  email: EMAIL,
  signedInAt: ago(60),
  secondStepSetUp: false,
  ...changes,
});

function setUp(memory: Memory, session = opened()) {
  memory.auth.session.mockResolvedValue(session);
  return () => currentSession(memory)(SENT);
}

const holding = (...roles: Role[]) => inMemory({ email: EMAIL, roles, subject: "subject-1" });

const actor = (...roles: Role[]) => ({
  status: "signed-in",
  actor: { userId: "u1", roles, emailVerified: true },
  email: EMAIL,
});

describe("a request", () => {
  it("without a session is signed out, and nothing is looked up or ended", async () => {
    const memory = holding("volunteer");
    await expect(currentSession(memory)(SENT)).resolves.toEqual({
      status: "signed-out",
      cookies: [],
    });
    expect(memory.auth.session).toHaveBeenCalledWith(SENT);
    expect(memory.auth.signOut).not.toHaveBeenCalled();
  });

  it("with one is from the user it is linked to, with the roles held now", async () => {
    const memory = holding("volunteer");
    const current = setUp(memory);
    await expect(current()).resolves.toEqual(actor("volunteer"));
    memory.roles.set("u1", ["volunteer", "host_member"]);
    await expect(current()).resolves.toEqual(actor("volunteer", "host_member"));
  });

  it("repairs a link that is missing, and that the address was verified", async () => {
    const memory = inMemory({ email: EMAIL, roles: ["volunteer"], verified: false });
    await expect(setUp(memory)()).resolves.toEqual(actor("volunteer"));
    expect([...memory.links]).toEqual([["subject-1", "u1"]]);
    expect(memory.saved.get("u1")?.emailVerifiedAt).toEqual(NOW);
  });

  it("is signed out when the app has nobody for the account", async () => {
    const memory = inMemory();
    await expect(setUp(memory)()).resolves.toEqual(SIGNED_OUT);
    expect(memory.auth.signOut).toHaveBeenCalledWith(SENT);
    expect(memory.saved.size).toBe(0);
  });

  it("is signed out when the account's user has another address now", async () => {
    const memory = inMemory({ email: "new@example.test", subject: "subject-1" });
    await expect(setUp(memory)()).resolves.toEqual(SIGNED_OUT);
  });

  it("stays signed in for someone whose roles have all gone, with none", async () => {
    await expect(setUp(holding())()).resolves.toEqual(actor());
  });

  const unverified = () => inMemory({ email: EMAIL, roles: ["volunteer"], verified: false });
  const failing = (memory: Memory, error: Error, times: number) => {
    const { markEmailVerified } = memory.users;
    let left = times;
    memory.users.markEmailVerified = (context, read) => {
      if (left === 0) return markEmailVerified(context, read);
      left -= 1;
      return Promise.reject(error);
    };
    return setUp(memory);
  };

  it("looks again when another request repaired the user at the same time", async () => {
    const current = failing(unverified(), new StaleWriteError(), 1);
    await expect(current()).resolves.toEqual(actor("volunteer"));
  });

  it.each([
    ["a second stale write", new StaleWriteError(), 2],
    ["any other failure", new Error("no database"), 1],
  ])("fails on %s", async (_, error, times) => {
    await expect(failing(unverified(), error, times)()).rejects.toBe(error);
  });
});

describe("an Admin's request", () => {
  const LIMIT = signInSeconds(["admin"]);

  it("is theirs when the second step is set up", async () => {
    const current = setUp(holding("admin"), opened({ secondStepSetUp: true }));
    await expect(current()).resolves.toEqual(actor("admin"));
  });

  it("may only set the second step up until it is", async () => {
    const current = setUp(holding("host_member", "admin"));
    await expect(current()).resolves.toStrictEqual({
      status: "second-step-setup",
      userId: "u1",
      named: false,
    });
  });

  it.each([true, false])(
    "is signed out once the session is as old as an Admin's may be (second step: %s)",
    async (secondStepSetUp) => {
      const memory = holding("admin");
      const current = setUp(memory, opened({ signedInAt: ago(LIMIT), secondStepSetUp }));
      await expect(current()).resolves.toEqual(SIGNED_OUT);
      expect(memory.auth.signOut).toHaveBeenCalledWith(SENT);
    },
  );

  it("is theirs a second before that", async () => {
    const session = opened({ signedInAt: ago(LIMIT - 1), secondStepSetUp: true });
    await expect(setUp(holding("admin"), session)()).resolves.toEqual(actor("admin"));
  });

  it("leaves another's session its longer life", async () => {
    const session = opened({ signedInAt: ago(LIMIT * 10) });
    await expect(setUp(holding("volunteer"), session)()).resolves.toEqual(actor("volunteer"));
  });
});

describe("signing out", () => {
  it("ends the browser's session, and answers with the cookies to drop", async () => {
    const memory = inMemory();
    await expect(signOut(memory)(SENT)).resolves.toEqual([DROPPED]);
    expect(memory.auth.signOut).toHaveBeenCalledWith(SENT);
  });
});

describe("the name of whoever a request is from", () => {
  const named = (...roles: Role[]) => {
    const memory = holding(...roles);
    memory.saved.set("u1", { ...memory.saved.get("u1")!, name: "Ada Obi" });
    return memory;
  };

  it("comes with a sign-in", async () => {
    await expect(setUp(named("volunteer"))()).resolves.toMatchObject({ name: "Ada Obi" });
  });

  it("is only said to be there, to an Admin who owes the second step", async () => {
    await expect(setUp(named("admin"))()).resolves.toStrictEqual({
      status: "second-step-setup",
      userId: "u1",
      named: true,
    });
  });
});
