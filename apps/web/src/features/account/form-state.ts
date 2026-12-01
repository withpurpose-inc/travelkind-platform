// What a sign-in form is told after it has been sent.
export type FormError = "email" | "role" | "code" | "limited";

export type FormState = Readonly<{
  error?: FormError;
  // What was typed, to be shown again.
  email?: string;
  role?: string;
  // A new code was asked for.
  sent?: boolean;
}>;

export const NOTHING_SENT: FormState = {};
