// Asking for a code to sign in with.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { askForSignInCode } from "../actions";
import { EmailField } from "./email-field";
import { useFormFault } from "@/ui/form/fault";
import { ErrorMessage } from "./form-message";
import { NextStep } from "./next-step";
import { SubmitButton } from "./submit-button";

export function SignInForm({ next }: Readonly<{ next?: string }>) {
  const [state, send] = useActionState(askForSignInCode, NOTHING_SENT);
  const fault = useFormFault(state.error);
  return (
    <form action={send}>
      {next !== undefined && <input type="hidden" name="next" value={next} />}
      <EmailField value={state.email} fault={fault.of("email")} />
      <ErrorMessage id={fault.id} error={state.error} />
      <SubmitButton>{accountCopy.signIn.submit}</SubmitButton>
      <NextStep>
        <p className="text-caption">{accountCopy.signIn.next}</p>
      </NextStep>
    </form>
  );
}
