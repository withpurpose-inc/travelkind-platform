// One email address, as the email port takes it (ADR-06). What a person types as
// an address is checked by the same rule.
import { z } from "zod";

// The longest address mail can be sent to.
export const EMAIL_ADDRESS_LENGTH = 254;

const address = z.email().max(EMAIL_ADDRESS_LENGTH);

export const isEmailAddress = (text: string) => address.safeParse(text).success;
