// Accounts (docs/02, ADR-03): made by the server for a registration, with no
// password, and each saved change told to the app so that it can follow.
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { query } from "../../../../../tools/test-database";
import { createBetterAuth } from "../../../src/adapters/auth/better-auth/instance";
import { createAuthFixture, newAddress } from "./fixture";

const fixture = await createAuthFixture();

const told = (subject: string) => fixture.saved.filter((account) => account.subject === subject);

describe("an account", () => {
  it("is made without a password, and the app is told", async () => {
    const { email, subject } = await fixture.register();
    expect(told(subject)).toEqual([{ subject, email, emailVerified: false }]);
    expect(await query(fixture.url, "SELECT id FROM auth_account")).toEqual([]);
  });

  it("is proven by its first sign-in, and the app is told", async () => {
    const { email, subject } = await fixture.register();
    await fixture.signIn(email);
    expect(told(subject).at(-1)).toEqual({ subject, email, emailVerified: true });
  });

  // So an app record that was not saved has to be repaired when a sign-in is read.
  it("tells the app nothing at a later sign-in", async () => {
    const { email, subject } = await fixture.register();
    await fixture.signIn(email);
    const before = told(subject).length;
    await fixture.signIn(email);
    expect(told(subject)).toHaveLength(before);
  });

  it("stays when the app can't save its own record, and the caller finds out", async () => {
    const failing = createBetterAuth({
      ...fixture.settings,
      accountSaved: async () => {
        throw new Error("The database is away.");
      },
    });
    const email = newAddress();
    const { internalAdapter } = await failing.$context;
    const made = internalAdapter.createUser(
      { email, name: "", emailVerified: false },
      { method: "email-otp" },
    );
    await expect(made).rejects.toThrow("The database is away.");
    const kept = await query(fixture.url, `SELECT id FROM auth_user WHERE email = '${email}'`);
    expect(kept).toHaveLength(1);
  });

  it("can't be made with a password", async () => {
    const password = randomBytes(18).toString("base64url");
    const made = fixture.auth.api.signUpEmail({
      body: { email: newAddress(), name: "A person", password },
    });
    await expect(made).rejects.toThrow(/not enabled/i);
  });

  it("can't sign in with a password", async () => {
    const { email } = await fixture.register();
    const password = randomBytes(18).toString("base64url");
    const used = fixture.auth.api.signInEmail({ body: { email, password } });
    await expect(used).rejects.toThrow(/not enabled/i);
  });
});
