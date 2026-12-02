// Passing the second step, to finish a sign-in: with the authenticator app, or
// with a backup code.
"use client";

import type { SecondStepProof } from "@travelkind/core";
import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { passSecondStep } from "../actions";
import { useFormFault } from "@/ui/form/fault";
import { ErrorMessage } from "./form-message";
import { SubmitButton } from "./submit-button";
import { TextField } from "@/ui/form/text-field";

const { enter } = accountCopy.secondStep;

type Props = Readonly<{
  kind: SecondStepProof["kind"];
  intro: string;
  label: string;
  submit: string;
}>;

function ProofForm({ kind, intro, label, submit }: Props) {
  const [state, send] = useActionState(passSecondStep, NOTHING_SENT);
  const fault = useFormFault(state.error);
  return (
    <form action={send} className="mb-6">
      <input type="hidden" name="kind" value={kind} />
      <p className="mb-4 text-small">{intro}</p>
      <TextField
        name="code"
        label={label}
        required
        inputMode={kind === "authenticator" ? "numeric" : undefined}
        autoComplete="one-time-code"
        fault={fault.of("secondStep")}
      />
      <ErrorMessage id={fault.id} error={state.error} />
      <SubmitButton>{submit}</SubmitButton>
    </form>
  );
}

export function SecondStepProof() {
  return (
    <>
      <ProofForm
        kind="authenticator"
        intro={enter.body}
        label={enter.label}
        submit={enter.submit}
      />
      <ProofForm
        kind="backup"
        intro={enter.backupBody}
        label={enter.backupLabel}
        submit={enter.backupSubmit}
      />
      <p className="text-note">
        <PageLink href={routes.signIn} className="tap-target text-link underline">
          {enter.again}
        </PageLink>
      </p>
    </>
  );
}
