// One message goes to one address. A list, or a line break, could reach more.
import { isEmailAddress } from "@travelkind/core";

// The refusal does not repeat the value, which is someone's address.
export function assertRecipient(to: string): void {
  if (!isEmailAddress(to)) throw new Error("The recipient must be a single email address");
}
