// Setting up the second step: the key for an authenticator app, the backup codes,
// and the code that shows the app has it.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { keyOf, SETUP_INTENT } from "@/features/account/second-step-setup";
import { setUpSecondStep } from "../actions";
import { useFormFault } from "@/ui/form/fault";
import { ErrorMessage } from "./form-message";
import { SubmitButton } from "./submit-button";
import { TextField } from "@/ui/form/text-field";

const { setUp } = accountCopy.secondStep;
const SUBHEADING = "mb-3 text-small font-semibold";

export function SecondStepSetup() {
  const [state, send] = useActionState(setUpSecondStep, NOTHING_SENT);
  const fault = useFormFault(state.error);
  const { setup } = state;
  if (!setup) {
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
      <h2 className={SUBHEADING}>{setUp.keyTitle}</h2>
      <p className="mb-3 text-note">{setUp.keyBody}</p>
      <dl className="mb-6">
        <dt className="mb-3 text-note font-semibold">{setUp.keyLabel}</dt>
        <dd className="break-all font-mono text-small">{keyOf(setup)}</dd>
      </dl>
      <h2 className={SUBHEADING}>{setUp.backupTitle}</h2>
      <p className="mb-3 text-note">{setUp.backupBody}</p>
      <ul className="mb-6 grid gap-1 font-mono text-small">
        {setup.backupCodes.map((code) => (
          <li key={code}>{code}</li>
        ))}
      </ul>
      <h2 className={SUBHEADING}>{setUp.confirmTitle}</h2>
      <form action={send}>
        <input type="hidden" name="intent" value={SETUP_INTENT.confirm} />
        <TextField
          name="code"
          label={setUp.confirmLabel}
          required
          inputMode="numeric"
          autoComplete="one-time-code"
          fault={fault.of("setupCode")}
        />
        <ErrorMessage id={fault.id} error={state.error} />
        <SubmitButton>{setUp.confirmSubmit}</SubmitButton>
      </form>
    </>
  );
}
