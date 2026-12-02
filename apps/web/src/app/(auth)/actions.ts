// The sign-in forms' Server Actions (Next.js). Keep their names: a form already
// open names the one it sends to (docs/02, ADR-09).
"use server";

import type { FormState } from "@/features/account/form-state";
import {
  submitCode,
  submitNewCode,
  submitRegistration,
  submitSignIn,
} from "@/server/account-forms";
import { submitSecondStep, submitSecondStepSetup } from "@/server/second-step-forms";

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

export async function passSecondStep(_: FormState, form: FormData): Promise<FormState> {
  return submitSecondStep(form);
}

export async function setUpSecondStep(before: FormState, form: FormData): Promise<FormState> {
  return submitSecondStepSetup(before, form);
}
