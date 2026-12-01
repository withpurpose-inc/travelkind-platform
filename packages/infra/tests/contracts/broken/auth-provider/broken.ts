// An auth provider that is the in-memory one with one thing changed.
import type { AuthProvider, ProviderSession } from "@travelkind/core";
import { fakeSubject, type FakeFaults } from "../../auth-provider/fake-subject";
import type { AuthSubject } from "../../auth-provider/subject";
import type { Create } from "../../contract";

// The methods to put in place of the real ones.
export type Break = (real: AuthProvider, auth: AuthSubject) => Partial<AuthProvider>;

export function broken(change: Break, faults?: FakeFaults): Create<AuthSubject> {
  return async () => {
    const auth = fakeSubject(faults);
    const provider = { ...auth.provider, ...change(auth.provider, auth) };
    return { subject: { ...auth, provider } };
  };
}

// Sound but for what it is given to work with.
export const faulty = (faults: FakeFaults) => broken(() => ({}), faults);

export const SOMEONE: ProviderSession = {
  subject: "someone",
  email: "someone@example.test",
  signedInAt: new Date(),
  secondStepSetUp: false,
};
