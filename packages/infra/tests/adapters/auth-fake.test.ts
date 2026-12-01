// The in-memory auth provider behaves as the real ones must.
import { LONGEST_SIGN_IN_SECONDS, SECOND_STEP } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { createFakeAuthProvider } from "../../src/adapters/auth/fake";
import { AUTH_CASES } from "../contracts/auth-provider";
import { fakeSubject } from "../contracts/auth-provider/fake-subject";
import {
  awaiting,
  begun,
  byAuthenticator,
  codeFor,
  newAccount,
  withSecondStep,
} from "../contracts/auth-provider/subject";
import { BROKEN_AUTH_PROVIDERS } from "../contracts/broken/auth-provider";
import { describeBroken, describeContract } from "../contracts/contract";

describeContract("the fake auth provider", AUTH_CASES, async () => ({ subject: fakeSubject() }));

describeBroken("auth provider", AUTH_CASES, BROKEN_AUTH_PROVIDERS);

describe("the fake auth provider", () => {
  it("calls itself the fake provider", () => {
    expect(createFakeAuthProvider({ rolesOf: async () => [] }).name).toBe("fake");
  });

  it("makes up codes, secrets and backup codes that differ", async () => {
    const auth = fakeSubject();
    const { email } = await newAccount(auth);
    const codes = new Set<string>();
    for (let asked = 0; asked < 5; asked += 1) codes.add(await codeFor(auth, email));
    expect(codes.size).toBeGreaterThan(1);
    const [one, two] = [await begun(auth), await begun(auth)];
    expect(one.setupUri).not.toBe(two.setupUri);
    expect(one.backupCodes).not.toEqual(two.backupCodes);
  });

  it("has the browser keep each cookie as long as what it stands for", async () => {
    const auth = fakeSubject();
    const { email } = await newAccount(auth);
    const first = await auth.provider.signIn(email, await codeFor(auth, email));
    expect(first).toMatchObject({ cookies: [{ maxAgeSeconds: LONGEST_SIGN_IN_SECONDS }] });
    const account = await withSecondStep(auth);
    const waiting = await auth.provider.signIn(account.email, await codeFor(auth, account.email));
    expect(waiting).toMatchObject({ cookies: [{ maxAgeSeconds: SECOND_STEP.validSeconds }] });
    const passed = await auth.provider.passSecondStep(
      await awaiting(auth, account.email),
      byAuthenticator(auth, account.setupUri),
    );
    // The waiting sign-in's cookie is dropped with it.
    expect(passed?.map(({ maxAgeSeconds }) => maxAgeSeconds)).toEqual([LONGEST_SIGN_IN_SECONDS, 0]);
  });
});
