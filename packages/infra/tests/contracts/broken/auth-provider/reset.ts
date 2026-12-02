// Providers that get the reset of a second step wrong, one way each.
import type { Create } from "../../contract";
import type { AuthSubject } from "../../auth-provider/subject";
import { broken, type Break } from "./broken";

// Says it is done, and does nothing.
const resetsNothing: Break = () => ({ resetSecondStep: async () => true });

// Says there was a second step to take away whether or not there was.
const alwaysSaysYes: Break = (real) => ({
  async resetSecondStep(email) {
    await real.resetSecondStep(email);
    return true;
  },
});

// Lower-cases letters outside ASCII too.
const lowerCases: Break = (real) => ({
  resetSecondStep: (email) => real.resetSecondStep(email.toLowerCase()),
});

export const BROKEN_RESET: Readonly<Record<string, Create<AuthSubject>>> = {
  "takes a second step away, so that a code alone signs in and a new one is set up":
    broken(resetsNothing),
  "ends the account's sign-ins, and refuses what the old second step proves": broken(resetsNothing),
  "has nothing to reset for an account without a second step or an address without one":
    broken(alwaysSaysYes),
  "takes the address of a reset in any capitals, and never a look-alike for it": broken(lowerCases),
};
