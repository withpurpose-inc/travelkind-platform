// The address a person typed, as it is kept: nothing when it is not one address
// that mail can be sent to.
import { isEmailAddress } from "../ports";
import { normaliseEmail } from "./email";

export function typedAddress(typed: string): string | undefined {
  const address = typed.trim();
  // Only ASCII passes, so making capitals small can't change whose it is.
  return isEmailAddress(address) ? normaliseEmail(address) : undefined;
}
