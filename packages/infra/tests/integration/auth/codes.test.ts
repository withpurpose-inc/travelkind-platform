// The codes people sign in with (docs/02, ADR-03): 6 digits, 10 minutes, 3
// tries, once, stored hashed, and no account for an address that has none.
import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createBetterAuth } from "../../../src/adapters/auth/better-auth/instance";
import { createAuthFixture, newAddress, wrongCode } from "./fixture";

const fixture = await createAuthFixture();

type Stored = { value: string; seconds: number };

const stored = (email: string) =>
  query<Stored>(
    fixture.url,
    `SELECT value, round(extract(epoch FROM expires_at - created_at))::int AS seconds
     FROM auth_verification WHERE identifier = 'sign-in-otp-${email}'`,
  );

const accounts = (email: string) =>
  query(fixture.url, `SELECT id FROM auth_user WHERE email = '${email}'`);

const registered = async () => (await fixture.register()).email;

describe("asking for a code", () => {
  it("sends six digits through the function the app supplies", async () => {
    const email = await registered();
    await expect(fixture.askForCode(email)).resolves.toEqual({ success: true });
    expect(fixture.codesFor(email)).toEqual([expect.stringMatching(/^\d{6}$/)]);
  });

  it("answers an address with no account the same, and sends and keeps nothing", async () => {
    const email = newAddress();
    await expect(fixture.askForCode(email)).resolves.toEqual({ success: true });
    expect(fixture.codesFor(email)).toEqual([]);
    expect(await stored(email)).toEqual([]);
    expect(await accounts(email)).toEqual([]);
  });

  it("sends no code for the library's other purposes", async () => {
    const email = await registered();
    await fixture.auth.api.sendVerificationOTP({ body: { email, type: "forget-password" } });
    await fixture.auth.api.sendVerificationOTP({ body: { email, type: "email-verification" } });
    expect(fixture.codesFor(email)).toEqual([]);
  });

  // The app has to notice this itself: the library only logs it.
  it("reports success even when the code could not be sent", async () => {
    const email = await registered();
    const failing = createBetterAuth({
      ...fixture.settings,
      sendCode: async () => {
        throw new Error("The queue is away.");
      },
    });
    const asked = failing.api.sendVerificationOTP({ body: { email, type: "sign-in" } });
    await expect(asked).resolves.toEqual({ success: true });
  });
});

describe("a stored code", () => {
  it("lasts ten minutes", async () => {
    const email = await registered();
    await fixture.askForCode(email);
    const [{ seconds }] = await stored(email);
    expect(seconds).toBeGreaterThanOrEqual(599);
    expect(seconds).toBeLessThanOrEqual(600);
  });

  it("can't be read back, or matched with a plain hash of it", async () => {
    const email = await registered();
    const code = await fixture.newCode(email);
    const [{ value }] = await stored(email);
    expect(value).not.toContain(code);
    const plain = createHash("sha256").update(code).digest("base64url");
    expect(value).not.toContain(plain);
  });

  it("is useless without the app's secret", async () => {
    const email = await registered();
    const code = await fixture.newCode(email);
    const other = createBetterAuth({
      ...fixture.settings,
      secret: randomBytes(32).toString("base64url"),
    });
    const used = other.api.signInEmailOTP({ body: { email, otp: code } });
    await expect(used).rejects.toThrow(/invalid otp/i);
  });
});

describe("using a code", () => {
  it("signs in once", async () => {
    const email = await registered();
    const code = await fixture.newCode(email);
    await expect(fixture.useCode(email, code)).resolves.toMatchObject({
      response: { user: { email } },
    });
    await expect(fixture.useCode(email, code)).rejects.toThrow(/invalid otp/i);
  });

  it("signs in once when used several times at the same moment", async () => {
    const { email, subject } = await fixture.register();
    const code = await fixture.newCode(email);
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => fixture.useCode(email, code)),
    );
    expect(results.filter(({ status }) => status === "fulfilled")).toHaveLength(1);
    expect(await fixture.sessions(subject)).toHaveLength(1);
  });

  it("is refused once its time has passed", async () => {
    const email = await registered();
    const code = await fixture.newCode(email);
    await query(
      fixture.url,
      `UPDATE auth_verification SET expires_at = now() - interval '1 second'
       WHERE identifier = 'sign-in-otp-${email}'`,
    );
    await expect(fixture.useCode(email, code)).rejects.toThrow(/expired/i);
  });

  it("still works after two wrong tries", async () => {
    const email = await registered();
    const code = await fixture.newCode(email);
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await expect(fixture.useCode(email, wrongCode(code))).rejects.toThrow(/invalid otp/i);
    }
    await expect(fixture.useCode(email, code)).resolves.toBeDefined();
  });

  it("is dead after three wrong tries", async () => {
    const { email, subject } = await fixture.register();
    const code = await fixture.newCode(email);
    for (let attempt = 0; attempt < 3; attempt += 1) {
      await expect(fixture.useCode(email, wrongCode(code))).rejects.toThrow(/invalid otp/i);
    }
    await expect(fixture.useCode(email, code)).rejects.toThrow(/too many attempts/i);
    expect(await fixture.sessions(subject)).toEqual([]);
  });

  it("is replaced by a newer one", async () => {
    const email = await registered();
    const first = await fixture.newCode(email);
    let second = await fixture.newCode(email);
    // Two codes can be the same by chance, once in a million.
    if (second === first) second = await fixture.newCode(email);
    expect(second).not.toBe(first);
    await expect(fixture.useCode(email, first)).rejects.toThrow(/invalid otp/i);
    await expect(fixture.useCode(email, second)).resolves.toBeDefined();
  });

  it("never makes an account", async () => {
    const email = await registered();
    const code = await fixture.newCode(email);
    await query(fixture.url, `DELETE FROM auth_user WHERE email = '${email}'`);
    await expect(fixture.useCode(email, code)).rejects.toThrow(/invalid otp/i);
    expect(await accounts(email)).toEqual([]);
  });
});
