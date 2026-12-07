// Passing the second step, to finish a sign-in: with the authenticator app, or
// with a backup code, which is set aside until it is wanted.
"use client";

import type { SecondStepProof } from "@travelkind/core";
import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NOTHING_SENT } from "@/features/account/form-state";
import { routes } from "@/features/site/routes";
import { Disclosure } from "@/ui/disclosure";
import { CodeField } from "@/ui/form/code-field";
import { useFormFault } from "@/ui/form/fault";
import { PageLink } from "@/ui/page-link";
import { passSecondStep } from "../actions";
import { ErrorMessage } from "./form-message";
import { SubmitButton } from "./submit-button";

const { enter } = accountCopy.secondStep;

// What each way of passing it asks for. A way with a summary is set aside.
type Way = Readonly<{
  kind: SecondStepProof["kind"];
  intro: string;
  label: string;
  submit: string;
  summary?: string;
}>;

const WAYS: ReadonlyArray<Way> = [
  { kind: "authenticator", intro: enter.body, label: enter.label, submit: enter.submit },
  {
    kind: "backup",
    intro: enter.backupBody,
    label: enter.backupLabel,
    submit: enter.backupSubmit,
    summary: enter.backupSummary,
  },
];

function ProofForm({ kind, intro, label, submit, summary }: Way) {
  const [state, send] = useActionState(passSecondStep, NOTHING_SENT);
  const fault = useFormFault(state.error);
  const form = (
    <form action={send} className="mb-6">
      <input type="hidden" name="kind" value={kind} />
      <p className="mb-4 text-small">{intro}</p>
      <CodeField
        name="code"
        label={label}
        inputMode={kind === "authenticator" ? "numeric" : undefined}
        fault={fault.of("secondStep")}
      />
      <ErrorMessage id={fault.id} error={state.error} />
      <SubmitButton>{submit}</SubmitButton>
    </form>
  );
  if (summary === undefined) return form;
  // Open once it has something to say, without scripts too.
  return (
    <Disclosure summary={summary} open={state.error !== undefined}>
      {form}
    </Disclosure>
  );
}

export function SecondStepProof() {
  return (
    <>
      {WAYS.map((way) => (
        <ProofForm key={way.kind} {...way} />
      ))}
      <p className="mt-4 text-note">
        <PageLink href={routes.signIn} className="tap-target text-link underline">
          {enter.again}
        </PageLink>
      </p>
    </>
  );
}
