// What the adapter leaves in the database (docs/02, ADR-03; docs/02 §4).
import { createHash, randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createBetterAuth } from "../../../src/adapters/auth/better-auth/instance";
import { createBetterAuthProvider } from "../../../src/adapters/auth/better-auth/provider";
import {
  codeFor,
  newAccount,
  newAddress,
  REFUSED,
  signedIn,
  withSecondStep,
} from "../../contracts/auth-provider/subject";
import { decodeBase32 } from "../../../../../tools/authenticator";
import { createAuthFixture } from "./fixture";

const { subject: auth, settings, url } = await createAuthFixture();

const storedCode = async (email: string) => {
  const [row] = await query<{ value: string }>(
    url,
    `SELECT value FROM auth_verification WHERE identifier = 'sign-in-otp-${email}'`,
  );
  return row.value;
};

describe("a stored code", () => {
  it("can't be read back, or matched with a plain hash of it", async () => {
    const { email } = await newAccount(auth);
    const code = await codeFor(auth, email);
    const value = await storedCode(email);
    expect(value).not.toContain(code);
    expect(value).not.toContain(createHash("sha256").update(code).digest("base64url"));
  });

  it("is useless without the app's secret", async () => {
    const { email } = await newAccount(auth);
    const code = await codeFor(auth, email);
    const secret = randomBytes(32).toString("base64url");
    const other = createBetterAuthProvider({ ...settings, secret });
    expect(await other.signIn(email, code)).toEqual(REFUSED);
    expect(await auth.provider.signIn(email, code)).toMatchObject({ outcome: "signed-in" });
  });
});

describe("a stored second step", () => {
  it("has neither the secret nor the backup codes readable", async () => {
    const { subject, setupUri, backupCodes } = await withSecondStep(auth);
    const [row] = await query<{ secret: string; backup_codes: string }>(
      url,
      `SELECT secret, backup_codes FROM auth_two_factor WHERE user_id = '${subject}'`,
    );
    const shown = new URL(setupUri).searchParams.get("secret") ?? "";
    // Neither as the address writes it, nor as what the codes are worked from.
    expect(row.secret).not.toContain(shown);
    expect(row.secret).not.toContain(decodeBase32(shown).toString());
    expect(backupCodes.length).toBeGreaterThan(0);
    for (const code of backupCodes) expect(row.backup_codes).not.toContain(code);
  });
});

describe("a stored sign-in", () => {
  it("holds nothing about the person's address or browser", async () => {
    const { email, subject } = await newAccount(auth);
    await signedIn(auth, email);
    const rows = await query(
      url,
      `SELECT ip_address, user_agent FROM auth_session WHERE user_id = '${subject}'`,
    );
    expect(rows).toEqual([{ ip_address: null, user_agent: null }]);
  });
});

describe("an account that can't be saved", () => {
  it("is a failure the caller is told of", async () => {
    const email = newAddress();
    await query(
      url,
      `ALTER TABLE auth_user ADD CONSTRAINT refused CHECK (email <> '${email}') NOT VALID`,
    );
    await expect(auth.provider.addAccount(email)).rejects.toThrow();
    expect(await query(url, `SELECT 1 FROM auth_user WHERE email = '${email}'`)).toEqual([]);
  });
});

describe("a code whose account has since been removed", () => {
  it("makes no account again", async () => {
    const { email } = await newAccount(auth);
    const code = await codeFor(auth, email);
    await query(url, `DELETE FROM auth_user WHERE email = '${email}'`);
    expect(await auth.provider.signIn(email, code)).toEqual(REFUSED);
    expect(await query(url, `SELECT 1 FROM auth_user WHERE email = '${email}'`)).toEqual([]);
  });
});

describe("a sign-in that can't be ended", () => {
  // The database reads it, and refuses to remove it.
  it("is not reported as signed out", async () => {
    const { email, subject } = await newAccount(auth);
    const held = await signedIn(auth, email);
    await query(
      url,
      `CREATE FUNCTION keep_sign_in() RETURNS trigger LANGUAGE plpgsql
         AS $$ BEGIN RAISE EXCEPTION 'kept'; END $$;
       CREATE TRIGGER keep_sign_in BEFORE DELETE ON auth_session FOR EACH ROW
         WHEN (OLD.user_id = '${subject}') EXECUTE FUNCTION keep_sign_in();`,
    );
    await expect(auth.provider.signOut(held)).rejects.toThrow();
    expect(await auth.provider.session(held)).toBeDefined();
  });
});

describe("a second step the library holds to be set up", () => {
  // Its two records of this disagree only if something else changed them.
  it("is not started over", async () => {
    const { email, subject } = await withSecondStep(auth);
    await query(url, `UPDATE auth_user SET two_factor_enabled = false WHERE id = '${subject}'`);
    const held = await signedIn(auth, email);
    expect(await auth.provider.startSecondStep(held)).toBeUndefined();
  });
});

describe("passwords", () => {
  const library = createBetterAuth(settings);
  const password = randomBytes(18).toString("base64url");

  it("are none: signing in by code saves no record of one", async () => {
    await signedIn(auth, (await newAccount(auth)).email);
    expect(await query(url, "SELECT id FROM auth_account")).toEqual([]);
  });

  it("make no account", async () => {
    const body = { email: newAddress(), name: "A person", password };
    await expect(library.api.signUpEmail({ body })).rejects.toThrow(/not enabled/i);
  });

  it("sign nobody in", async () => {
    const { email } = await newAccount(auth);
    const used = library.api.signInEmail({ body: { email, password } });
    await expect(used).rejects.toThrow(/not enabled/i);
  });
});
