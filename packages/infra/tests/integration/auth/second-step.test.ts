// The second step (docs/02, ADR-03): once an authenticator app is set up, the
// emailed code alone opens no sign-in.
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { authenticatorCode, decodeBase32 } from "./authenticator";
import { cookiesAfter, createAuthFixture, wrongCode } from "./fixture";

const fixture = await createAuthFixture();

const HOUR = 60 * 60;

// Starts setting up the second step, which the app's first code then confirms.
async function startSetUp(signedIn: Headers) {
  const setUp = await fixture.auth.api.enableTwoFactor({ body: {}, headers: signedIn });
  if (!("totpURI" in setUp) || !setUp.totpURI || !setUp.backupCodes) {
    throw new Error("No authenticator was set up.");
  }
  return { totpURI: setUp.totpURI, backupCodes: setUp.backupCodes };
}

// An Admin who has set up their authenticator app, and is signed out.
async function enrolledAdmin() {
  const { email, subject } = await fixture.register();
  fixture.roles.set(subject, ["admin"]);
  const signedIn = await fixture.signIn(email);
  const { totpURI, backupCodes } = await startSetUp(signedIn);
  const confirmed = await fixture.auth.api.verifyTOTP({
    body: { code: authenticatorCode(totpURI) },
    headers: signedIn,
    returnHeaders: true,
  });
  const headers = cookiesAfter(confirmed.headers, signedIn);
  await fixture.auth.api.signOut({ headers });
  return { email, subject, totpURI, backupCodes };
}

// The first step alone: the emailed code.
async function firstStep(email: string) {
  const answer = await fixture.useCode(email, await fixture.newCode(email));
  return { response: answer.response, cookies: cookiesAfter(answer.headers) };
}

const secondStep = (code: string, headers: Headers) =>
  fixture.auth.api.verifyTOTP({ body: { code }, headers, returnHeaders: true });

const wrongFor = (address: string) => wrongCode(authenticatorCode(address));

describe("an Admin with a second step", () => {
  it("gets no sign-in from the emailed code alone", async () => {
    const { email, subject } = await enrolledAdmin();
    const { response, cookies } = await firstStep(email);
    expect(response).toMatchObject({ twoFactorRedirect: true, twoFactorMethods: ["totp"] });
    expect(response).not.toHaveProperty("token");
    // What waits for the second step is a cookie named like the others.
    expect(cookies.get("cookie")).toMatch(/^__Secure-auth\.two_factor=[^;]+$/);
    await expect(fixture.sessionOf(cookies)).resolves.toBeNull();
    expect(await fixture.sessions(subject)).toEqual([]);
  });

  it("is signed in for 12 hours by the app's code", async () => {
    const { email, subject, totpURI } = await enrolledAdmin();
    const { cookies } = await firstStep(email);
    const answer = await secondStep(authenticatorCode(totpURI), cookies);
    await expect(fixture.sessionOf(cookiesAfter(answer.headers, cookies))).resolves.toMatchObject({
      user: { id: subject },
    });
    expect(await fixture.sessions(subject)).toEqual([
      expect.objectContaining({ seconds: 12 * HOUR }),
    ]);
  });

  it("is not signed in by a wrong code", async () => {
    const { email, subject, totpURI } = await enrolledAdmin();
    const { cookies } = await firstStep(email);
    await expect(secondStep(wrongFor(totpURI), cookies)).rejects.toThrow(/invalid code/i);
    expect(await fixture.sessions(subject)).toEqual([]);
  });

  it("is not signed in by the app's code without the first step", async () => {
    const { subject, totpURI } = await enrolledAdmin();
    const used = secondStep(authenticatorCode(totpURI), new Headers());
    await expect(used).rejects.toThrow(/two factor cookie/i);
    expect(await fixture.sessions(subject)).toEqual([]);
  });

  it("has five tries, then must start again", async () => {
    const { email, subject, totpURI } = await enrolledAdmin();
    const { cookies } = await firstStep(email);
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await expect(secondStep(wrongFor(totpURI), cookies)).rejects.toThrow(/invalid code/i);
    }
    const late = secondStep(authenticatorCode(totpURI), cookies);
    await expect(late).rejects.toThrow(/too many attempts/i);
    expect(await fixture.sessions(subject)).toEqual([]);
  });

  it("can use each backup code once", async () => {
    const { email, subject, backupCodes } = await enrolledAdmin();
    const use = async () => {
      const { cookies } = await firstStep(email);
      return fixture.auth.api.verifyBackupCode({
        body: { code: backupCodes[0] },
        headers: cookies,
      });
    };
    await expect(use()).resolves.toBeDefined();
    expect(await fixture.sessions(subject)).toHaveLength(1);
    await expect(use()).rejects.toThrow(/invalid backup code/i);
    expect(await fixture.sessions(subject)).toHaveLength(1);
  });

  // A known limit of the library, recorded in ADR-03.
  it("can use the app's code again while it is current", async () => {
    const { email, totpURI } = await enrolledAdmin();
    const code = authenticatorCode(totpURI);
    for (let time = 0; time < 2; time += 1) {
      const { cookies } = await firstStep(email);
      await expect(secondStep(code, cookies)).resolves.toBeDefined();
    }
  });

  it("has neither the app's secret nor the backup codes readable in the database", async () => {
    const { subject, totpURI, backupCodes } = await enrolledAdmin();
    const [row] = await query<{ secret: string; backup_codes: string }>(
      fixture.url,
      `SELECT secret, backup_codes FROM auth_two_factor WHERE user_id = '${subject}'`,
    );
    const shown = new URL(totpURI).searchParams.get("secret") ?? "";
    // Neither as the address writes it, nor as what the codes are worked from.
    expect(row.secret).not.toContain(shown);
    expect(row.secret).not.toContain(decodeBase32(shown).toString());
    for (const code of backupCodes) expect(row.backup_codes).not.toContain(code);
  });
});

describe("setting up a second step", () => {
  it("does not make the sign-in that did it last longer", async () => {
    const { email, subject } = await fixture.register();
    fixture.roles.set(subject, ["admin"]);
    const signedIn = await fixture.signIn(email);
    await fixture.age(subject, "2 hours");
    const [before] = await fixture.sessions(subject);
    const { totpURI } = await startSetUp(signedIn);
    await secondStep(authenticatorCode(totpURI), signedIn);
    const after = await fixture.sessions(subject);
    expect(after).toEqual([expect.objectContaining({ expires_at: before.expires_at })]);
  });
});

// The app must keep such a sign-in from everything an Admin can do.
describe("an Admin who has not set one up", () => {
  it("is signed in by the emailed code, as anyone is", async () => {
    const { email, subject } = await fixture.register();
    fixture.roles.set(subject, ["admin"]);
    const cookies = await fixture.signIn(email);
    await expect(fixture.sessionOf(cookies)).resolves.toMatchObject({
      user: { id: subject, twoFactorEnabled: false },
    });
  });

  it("is not protected until the app's code has been confirmed", async () => {
    const { email, subject } = await fixture.register();
    const signedIn = await fixture.signIn(email);
    await startSetUp(signedIn);
    const cookies = await fixture.signIn(email);
    await expect(fixture.sessionOf(cookies)).resolves.toMatchObject({ user: { id: subject } });
  });
});
