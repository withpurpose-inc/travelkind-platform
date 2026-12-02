// Registering and signing in, from the form to the email and back, as the app
// will do it (docs/02, ADR-03).
import {
  askForCode,
  confirmCode,
  confirmSecondStep,
  currentSession,
  passSecondStep,
  register,
  SIGN_IN_CODE,
  SIGN_IN_RATE_LIMITS,
  signOut,
  startSecondStep,
  type SentCookies,
} from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { keep } from "../contracts/auth-provider/subject";
import { accountApp } from "./account-app";
import { authenticatorCode } from "../../../../tools/authenticator";

const app = accountApp();
const CLIENT = "203.0.113.7";

const current = (sent: SentCookies) => currentSession(app.dependencies())(sent);

const history = () =>
  app.rows<{ action: string; actor_role: string }>(
    "SELECT action, actor_role FROM audit_event ORDER BY at, action",
  );

async function confirm(email: string, code: string, role?: string, sent: SentCookies = {}) {
  const result = await confirmCode(app.dependencies())({ email, code, role }, sent, CLIENT);
  const cookies = "cookies" in result ? keep(sent, result.cookies) : sent;
  return { ...result, sent: cookies };
}

// Registers the address, and answers with the code that arrives and one that is
// not it.
async function registration(email: string, role = "volunteer") {
  await register(app.dependencies())({ email, role }, CLIENT);
  const code = await app.nextCode(email);
  return { code, wrong: code === "000000" ? "000001" : "000000" };
}

// Registers the address and confirms the code.
async function join(email: string, role: string) {
  const { code } = await registration(email, role);
  return confirm(email, code, role);
}

describe("registering", () => {
  it("signs the person in with the role chosen, once the code is confirmed", async () => {
    const email = app.address();
    const form = { email: email.toUpperCase(), role: "host_member" };
    await expect(register(app.dependencies())(form, CLIENT)).resolves.toEqual({ outcome: "sent" });
    const code = await app.nextCode(email);
    expect(await app.rows('SELECT 1 FROM "user"')).toEqual([]);
    const confirmed = await confirm(email, code, "host_member");
    expect(confirmed.outcome).toBe("signed-in");
    await expect(current(confirmed.sent)).resolves.toMatchObject({
      status: "signed-in",
      actor: { roles: ["host_member"], emailVerified: true },
    });
    expect(await history()).toEqual([
      { action: "user.created", actor_role: "host_member" },
      { action: "user.role_granted", actor_role: "host_member" },
    ]);
  });

  it("refuses a wrong code, and the right one a second time", async () => {
    const email = app.address();
    const { code, wrong } = await registration(email);
    expect((await confirm(email, wrong, "volunteer")).outcome).toBe("refused");
    expect((await confirm(email, code, "volunteer")).outcome).toBe("signed-in");
    expect((await confirm(email, code, "volunteer")).outcome).toBe("refused");
  });

  it("refuses the right code after the last wrong try, until a new one", async () => {
    const email = app.address();
    const { code, wrong } = await registration(email);
    for (let at = 0; at < SIGN_IN_CODE.tries; at += 1) await confirm(email, wrong, "volunteer");
    expect((await confirm(email, code, "volunteer")).outcome).toBe("refused");
    expect(await app.rows('SELECT 1 FROM "user"')).toEqual([]);
    expect((await join(email, "volunteer")).outcome).toBe("signed-in");
  });

  it("adds no role for an address that has one", async () => {
    const email = app.address();
    const first = await join(email, "volunteer");
    await register(app.dependencies())({ email, role: "host_member" }, CLIENT);
    const second = await confirm(email, await app.nextCode(email), "host_member", first.sent);
    await expect(current(second.sent)).resolves.toMatchObject({ actor: { roles: ["volunteer"] } });
    // The session it replaced has ended.
    await expect(current(first.sent)).resolves.toMatchObject({ status: "signed-out" });
  });
});

describe("many people asking at once", () => {
  // A worker that took one code at a time would need twice as long.
  const BURST = 12;
  const SOON = { timeout: 12_000, interval: 250 };

  it("are all sent their codes without waiting in a line", async () => {
    const addresses = Array.from({ length: BURST }, () => app.address());
    const ask = register(app.dependencies());
    await Promise.all(
      addresses.map((email, at) => ask({ email, role: "volunteer" }, `203.0.113.${at}`)),
    );
    await vi.waitFor(async () => {
      const [{ sent }] = await app.rows<{ sent: number }>(
        "SELECT count(*)::int AS sent FROM notification WHERE status = 'sent'",
      );
      expect(sent).toBe(BURST);
    }, SOON);
  });
});

describe("signing in", () => {
  it("sends a code to someone known, who is signed out when they ask", async () => {
    const email = app.address();
    const joined = await join(email, "volunteer");
    await signOut(app.dependencies())(joined.sent);
    await expect(current(joined.sent)).resolves.toMatchObject({ status: "signed-out" });
    await askForCode(app.dependencies())(email, CLIENT);
    const back = await confirm(email, await app.nextCode(email));
    await expect(current(back.sent)).resolves.toMatchObject({ actor: { roles: ["volunteer"] } });
  });

  it("answers an unknown address the same, and sends and saves nothing", async () => {
    const email = app.address();
    await expect(askForCode(app.dependencies())(email, CLIENT)).resolves.toEqual({
      outcome: "sent",
    });
    expect(await app.rows("SELECT 1 FROM notification")).toEqual([]);
    expect(await app.rows("SELECT 1 FROM auth_user")).toEqual([]);
  });

  it("is limited for one client, and keeps no address among its counts", async () => {
    const email = app.address();
    const ask = () => askForCode(app.dependencies())(email, CLIENT);
    const { max } = SIGN_IN_RATE_LIMITS.codeRequest.fromClient;
    for (let at = 0; at < max; at += 1) await expect(ask()).resolves.toEqual({ outcome: "sent" });
    await expect(ask()).resolves.toEqual({ outcome: "limited" });
    const keys = await app.rows<{ key: string }>("SELECT key FROM rate_limit");
    expect(keys).toHaveLength(3);
    for (const { key } of keys) expect(key).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("an Admin saved by another way", () => {
  // As the command that makes the first Admin will leave them.
  async function saveAdmin() {
    const email = app.address();
    const { transaction, users } = app.dependencies();
    await transaction.run(async (context) => {
      const user = await users.add(context, { email });
      if (user) await users.grantRole(context, user.id, "admin");
    });
    return email;
  }

  async function signIn(email: string) {
    await askForCode(app.dependencies())(email, CLIENT);
    return confirm(email, await app.nextCode(email));
  }

  it("sets the second step up first, and then needs it each time", async () => {
    const email = await saveAdmin();
    const first = await signIn(email);
    await expect(current(first.sent)).resolves.toMatchObject({ status: "second-step-setup" });
    const started = await startSecondStep(app.dependencies())(first.sent, CLIENT);
    if (started.outcome !== "started") throw new Error(started.outcome);
    const authenticator = () => authenticatorCode(started.setup.setupUri);
    const confirmed = await confirmSecondStep(app.dependencies())(
      first.sent,
      authenticator(),
      CLIENT,
    );
    if (confirmed.outcome !== "confirmed") throw new Error(confirmed.outcome);
    const setUp = keep(first.sent, confirmed.cookies);
    await expect(current(setUp)).resolves.toMatchObject({ actor: { roles: ["admin"] } });

    const next = await signIn(email);
    expect(next.outcome).toBe("second-step-needed");
    // A code alone opens no session.
    await expect(current(next.sent)).resolves.toMatchObject({ status: "signed-out" });
    const proof = { kind: "authenticator", code: authenticator() } as const;
    const passed = await passSecondStep(app.dependencies())(next.sent, proof, CLIENT);
    if (passed.outcome !== "signed-in") throw new Error(passed.outcome);
    const full = keep(next.sent, passed.cookies);
    await expect(current(full)).resolves.toMatchObject({ actor: { roles: ["admin"] } });
    expect((await history()).map(({ action }) => action)).toEqual(["user.second_step_set_up"]);
  });
});
