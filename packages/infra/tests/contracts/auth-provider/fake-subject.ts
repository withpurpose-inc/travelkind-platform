// The in-memory provider as the contract cases need it, with the ways it can be
// made to go wrong.
import type { Role } from "@travelkind/core";
import { createFakeAuthProvider, fakeAuthenticatorCode } from "../../../src/adapters/auth/fake";
import type { AuthSubject } from "./subject";

export type FakeFaults = Readonly<{
  // Time never passes for the provider.
  timeStands?: boolean;
  // The provider is never told who holds which role.
  rolesUnknown?: boolean;
}>;

export function fakeSubject({ timeStands, rolesUnknown }: FakeFaults = {}): AuthSubject {
  const roles = new Map<string, ReadonlyArray<Role>>();
  let passedMs = 0;
  return {
    provider: createFakeAuthProvider({
      rolesOf: async (subject) => (rolesUnknown ? [] : (roles.get(subject) ?? [])),
      now: () => Date.now() + (timeStands ? 0 : passedMs),
    }),
    grant: async (subject, role) => {
      roles.set(subject, [...(roles.get(subject) ?? []), role]);
    },
    pass: async (seconds) => {
      passedMs += seconds * 1000;
    },
    authenticator: fakeAuthenticatorCode,
  };
}
