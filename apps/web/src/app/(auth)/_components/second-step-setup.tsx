// Setting up the second step: the code an authenticator app scans, the backup
// codes to keep, and then the code that shows the app has it. The backup codes
// come before the last: they are not shown again once it is confirmed.
"use client";

import { useActionState } from "react";
import { BackupCodes } from "@/features/account/backup-codes";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { SETUP_INTENT } from "@/features/account/second-step-setup";
import { CodeField } from "@/ui/form/code-field";
import { useFormFault } from "@/ui/form/fault";
import { TextField } from "@/ui/form/text-field";
import { NumberedSection } from "@/ui/numbered-section";
import { setUpSecondStep } from "../actions";
import { ErrorMessage } from "./form-message";
import { SetupScan } from "./setup-scan";
import { SubmitButton } from "./submit-button";

const { setUp } = accountCopy.secondStep;

// `askName` is for an Admin the app has no name for.
export function SecondStepSetup({ askName }: Readonly<{ askName: boolean }>) {
  const [state, send] = useActionState(setUpSecondStep, NOTHING_SENT);
  const fault = useFormFault(state.error);
  const { setup, qr } = state;
  if (!setup || !qr) {
    return (
      <form action={send}>
        <input type="hidden" name="intent" value={SETUP_INTENT.start} />
        <p className="mb-6 text-small">{setUp.body}</p>
        <ErrorMessage id={fault.id} error={state.error} />
        <SubmitButton>{setUp.start}</SubmitButton>
      </form>
    );
  }
  return (
    <>
      <NumberedSection number={1} title={setUp.keyTitle}>
        <SetupScan setup={setup} qr={qr} />
      </NumberedSection>
      <NumberedSection number={2} title={setUp.backupTitle}>
        <BackupCodes codes={setup.backupCodes} />
      </NumberedSection>
      <NumberedSection number={3} title={setUp.confirmTitle}>
        <form action={send}>
          <input type="hidden" name="intent" value={SETUP_INTENT.confirm} />
          {askName && (
            <TextField
              name="name"
              label={accountCopy.own.nameOptional}
              autoComplete="name"
              defaultValue={state.name}
              fault={fault.of("name")}
            />
          )}
          <CodeField
            name="code"
            label={setUp.confirmLabel}
            inputMode="numeric"
            fault={fault.of("setupCode")}
          />
          <ErrorMessage id={fault.id} error={state.error} />
          <SubmitButton>{setUp.confirmSubmit}</SubmitButton>
        </form>
      </NumberedSection>
    </>
  );
}
