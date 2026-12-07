// Moving the account to another address: the address first, then the code sent
// to it. The first form stays, to correct the address or send a new code.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { ADDRESS_INTENT, NO_ADDRESS_SENT } from "@/features/account/form-state";
import { CodeField } from "@/ui/form/code-field";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextField } from "@/ui/form/text-field";
import { changeOwnAddress } from "../actions";

const copy = accountCopy.own;

export function EmailForm() {
  const [state, send] = useActionState(changeOwnAddress, NO_ADDRESS_SENT);
  const fault = useFormFault(state.error);
  const message = state.error && copy.emailErrors[state.error];
  return (
    <>
      <form action={send}>
        <input type="hidden" name="intent" value={ADDRESS_INTENT.ask} />
        <TextField
          name="email"
          type="email"
          label={copy.newEmail}
          required
          autoComplete="email"
          defaultValue={state.typed}
          fault={fault.of("email") ?? fault.of("same")}
        />
        {!state.sentTo && <FaultMessage id={fault.id}>{message}</FaultMessage>}
        <DoneMessage>{state.changed && copy.emailChanged}</DoneMessage>
        <SubmitButton pendingLabel={accountCopy.sending}>{copy.sendCode}</SubmitButton>
      </form>
      {state.sentTo && (
        <form action={send} className="mt-6">
          <input type="hidden" name="intent" value={ADDRESS_INTENT.confirm} />
          <input type="hidden" name="email" value={state.sentTo} />
          <p role="status" className="mb-4 text-small wrap-anywhere">
            {copy.codeSent(state.sentTo)}
          </p>
          <CodeField
            name="code"
            label={copy.codeLabel}
            inputMode="numeric"
            fault={fault.of("code")}
          />
          <FaultMessage id={fault.id}>{message}</FaultMessage>
          <SubmitButton pendingLabel={accountCopy.sending}>{copy.changeEmail}</SubmitButton>
        </form>
      )}
    </>
  );
}
