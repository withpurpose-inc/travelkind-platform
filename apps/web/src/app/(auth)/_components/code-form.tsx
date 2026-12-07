// Entering the code that was emailed, or asking for another.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { QUIET_STYLE } from "@/ui/action-style";
import { enterCode, sendNewCode } from "../actions";
import { useFormFault } from "@/ui/form/fault";
import { ErrorMessage } from "./form-message";
import { PendingButton } from "@/ui/form/pending-button";
import { SubmitButton } from "./submit-button";
import { CodeField } from "@/ui/form/code-field";

export function CodeForm() {
  const [entered, enter] = useActionState(enterCode, NOTHING_SENT);
  const [asked, ask] = useActionState(sendNewCode, NOTHING_SENT);
  const { label, submit, again, sentAgain } = accountCopy.code;
  const enterFault = useFormFault(entered.error);
  const askFault = useFormFault(asked.error);
  return (
    <>
      <form action={enter}>
        <CodeField name="code" label={label} inputMode="numeric" fault={enterFault.of("code")} />
        <ErrorMessage id={enterFault.id} error={entered.error} />
        <SubmitButton>{submit}</SubmitButton>
      </form>
      <form action={ask} className="mt-4">
        <PendingButton pendingLabel={accountCopy.sending} className={QUIET_STYLE}>
          {again}
        </PendingButton>
        {asked.sent && (
          <p role="status" className="text-note">
            {sentAgain}
          </p>
        )}
        <ErrorMessage id={askFault.id} error={asked.error} />
      </form>
    </>
  );
}
