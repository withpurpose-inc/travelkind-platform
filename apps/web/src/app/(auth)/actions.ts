// The sign-in forms' Server Actions (Next.js). Keep their names: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { FormState } from "@/features/account/form-state";
import {
  submitCode,
  submitNewCode,
  submitRegistration,
  submitSignIn,
  submitSignOut,
} from "@/server/account-forms";

export async function createAccount(_: FormState, form: FormData): Promise<FormState> {
  return submitRegistration(form);
}

export async function askForSignInCode(_: FormState, form: FormData): Promise<FormState> {
  return submitSignIn(form);
}

export async function enterCode(_: FormState, form: FormData): Promise<FormState> {
  return submitCode(form);
}

export async function sendNewCode(): Promise<FormState> {
  return submitNewCode();
}

export async function leave(): Promise<void> {
  await submitSignOut();
}
