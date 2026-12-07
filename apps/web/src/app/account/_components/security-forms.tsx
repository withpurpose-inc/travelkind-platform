// Keeping the account safe: signing other devices out, and for an Admin, new
// backup codes or a new authenticator app, either proven by a current code.
"use client";

import { useActionState } from "react";
import { BackupCodes } from "@/features/account/backup-codes";
import { accountCopy } from "@/features/account/copy";
import { NO_SECURITY_SENT, SECURITY_INTENT } from "@/features/account/form-state";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { CodeField } from "@/ui/form/code-field";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { secureOwnAccount } from "../actions";

const copy = accountCopy.own;

function Button({ intent, children }: Readonly<{ intent: string; children: string }>) {
  return (
    <PendingButton
      name="intent"
      value={intent}
      pendingLabel={accountCopy.sending}
      className={SECONDARY_STYLE}
    >
      {children}
    </PendingButton>
  );
}

function SecondStepForm() {
  const [state, send] = useActionState(secureOwnAccount, NO_SECURITY_SENT);
  const fault = useFormFault(state.error);
  return (
    <form action={send} className="mt-6 border-t border-line pt-6">
      <p className="mb-4 text-note">{copy.proofHint}</p>
      <CodeField name="code" label={copy.proofLabel} fault={state.error && fault.id} />
      <FaultMessage id={fault.id}>{state.error && copy.proofErrors[state.error]}</FaultMessage>
      {state.backupCodes && (
        <div className="mb-6">
          <BackupCodes codes={state.backupCodes} />
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        <Button intent={SECURITY_INTENT.backupCodes}>{copy.newBackupCodes}</Button>
        <Button intent={SECURITY_INTENT.authenticator}>{copy.newAuthenticator}</Button>
      </div>
    </form>
  );
}

export function SecurityForms({ secondStep }: Readonly<{ secondStep: boolean }>) {
  const [state, send] = useActionState(secureOwnAccount, NO_SECURITY_SENT);
  return (
    <>
      <form action={send}>
        <DoneMessage>{state.othersSignedOut && copy.othersSignedOut}</DoneMessage>
        <Button intent={SECURITY_INTENT.others}>{copy.signOutOthers}</Button>
      </form>
      {secondStep && <SecondStepForm />}
    </>
  );
}
