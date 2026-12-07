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
