// Adding a version of the Host conditions.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { conditionsCopy } from "@/features/conditions/copy";
import { NOTHING_ADDED } from "@/features/conditions/states";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextArea } from "@/ui/form/text-area";
import { TextField } from "@/ui/form/text-field";
import { TickBox } from "@/ui/form/tick-box";
import { addConditionsVersion } from "../actions";

const { make, errors } = conditionsCopy.admin;

export function VersionForm() {
  const [state, send] = useActionState(addConditionsVersion, NOTHING_ADDED);
  const fault = useFormFault(state.error);
  const wrong = fault.of("invalid");
  return (
    <form action={send} noValidate>
      <p className="mb-6 text-small">{make.body}</p>
      <TextField
        key={state.made}
        name="label"
        label={make.label}
        defaultValue={state.label}
        fault={wrong}
      />
      <TextArea
        key={state.made}
        name="body"
        label={make.words}
        defaultValue={state.body}
        fault={wrong}
      />
      <TickBox name="current" label={make.current} />
      <FaultMessage id={fault.id}>{state.error && errors[state.error]}</FaultMessage>
      {state.made && (
        <p role="status" className="mb-4 text-note">
          {make.done(state.made)}
        </p>
      )}
      <SubmitButton pendingLabel={accountCopy.sending}>{make.submit}</SubmitButton>
    </form>
  );
}
