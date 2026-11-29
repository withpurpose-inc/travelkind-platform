// One message goes to one address. A list, or a line break, could reach more.
import { z } from "zod";

const address = z.email();

// The refusal does not repeat the value, which is someone's address.
export function assertRecipient(to: string): void {
  if (!address.safeParse(to).success) {
    throw new Error("The recipient must be a single email address");
  }
}
