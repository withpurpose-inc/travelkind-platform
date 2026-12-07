import type { QrPicture } from "@/ui/qr-code";
import type { SetupShown } from "./second-step-setup";

// What a sign-in form is told after it has been sent.
export type FormError =
  "email" | "role" | "code" | "limited" | "secondStep" | "setup" | "setupCode" | "name";

export type FormState = Readonly<{
  error?: FormError;
  // What was typed, to be shown again.
  email?: string;
  role?: string;
  name?: string;
  // A new code was asked for.
  sent?: boolean;
  // The second step being set up, which has to stay in view until it is confirmed.
  setup?: SetupShown;
  // Its address as a code to scan.
  qr?: QrPicture;
}>;

export const NOTHING_SENT: FormState = {};

// What the form of a person's own name is told after it has been sent.
export type NameState = Readonly<{
  error?: "name" | "stale";
  // What was typed, to be shown again.
  typed?: string;
  saved?: boolean;
}>;

export const NO_NAME_SENT: NameState = {};

// What the forms for moving to another address are told. Kept from one sending
// to the next: asking for a code, then confirming it.
export type AddressState = Readonly<{
  error?: "email" | "same" | "code" | "limited" | "signInAgain";
  // What was typed as the new address.
  typed?: string;
  // Where a code was asked to be sent, to be confirmed.
  sentTo?: string;
  changed?: boolean;
}>;

export const NO_ADDRESS_SENT: AddressState = {};

// What each of the two forms is for.
export const ADDRESS_INTENT = { ask: "ask", confirm: "confirm" } as const;

// What the security forms are told.
export type SecurityState = Readonly<{
  error?: "code" | "limited";
  othersSignedOut?: boolean;
  // The new ones, shown this once.
  backupCodes?: ReadonlyArray<string>;
}>;

export const NO_SECURITY_SENT: SecurityState = {};

// What each button of the security forms asks for.
export const SECURITY_INTENT = {
  others: "others",
  backupCodes: "backup-codes",
  authenticator: "authenticator",
} as const;
