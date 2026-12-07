// Providers that get a person's account safety wrong, one way each.
import type { Create } from "../../contract";
import type { AuthSubject } from "../../auth-provider/subject";
import { broken, type Break } from "./broken";

// Says it is done, and does nothing.
const endsNothing: Break = () => ({ endOtherSessions: async () => true });
const removesNothing: Break = () => ({ removeSecondStep: async () => true });

// Answers someone without a sign-in as done.
const alwaysSaysDone: Break = () => ({ endOtherSessions: async () => true });

// Hands out codes that were never saved.
const savesNoCodes: Break = () => ({ renewBackupCodes: async () => ["a", "b"] });

// Takes any proof at all.
const takesAnything: Break = () => ({
  renewBackupCodes: async () => ["a"],
  removeSecondStep: async () => true,
});

export const BROKEN_SECURITY: Readonly<Record<string, Create<AuthSubject>>> = {
  "ends an account's other sign-ins, keeping this one and everyone else's": broken(endsNothing),
  "ends nothing without a sign-in": broken(alwaysSaysDone),
  "gives new backup codes on the authenticator's code, and the old ones stop working":
    broken(savesNoCodes),
  "takes a backup code as the proof, and spends it": broken(takesAnything),
  "changes nothing of a second step on a wrong proof": broken(takesAnything),
  "has no second step to change without one, or without a sign-in": broken(takesAnything),
  "takes a second step away on its owner's proof, so that a new one is set up":
    broken(removesNothing),
};
