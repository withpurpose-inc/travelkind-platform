// One email address, as the email port takes it (ADR-06). What a person types as
// an address is checked by the same rule.
import { z } from "zod";

const address = z.email();

export const isEmailAddress = (text: string) => address.safeParse(text).success;
