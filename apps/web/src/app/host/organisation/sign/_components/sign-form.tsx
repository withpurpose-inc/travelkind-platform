// Signing the Host conditions: the name of whoever signs, and the acknowledgement.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { conditionsCopy } from "@/features/conditions/copy";
import { NOTHING_SIGNED } from "@/features/conditions/states";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextField } from "@/ui/form/text-field";
import { TickBox } from "@/ui/form/tick-box";
import { signTheConditions } from "../actions";

const { sign } = conditionsCopy;

// The version shown, which is what is signed if it is still the current one.
export function SignForm({ versionId }: Readonly<{ versionId: string }>) {
  const [state, send] = useActionState(signTheConditions, NOTHING_SIGNED);
  const fault = useFormFault(state.error);
  return (
    <form action={send} noValidate>
      <input type="hidden" name="version" value={versionId} />
      <TextField
        name="signatory"
        label={sign.name}
        required
        autoComplete="name"
        defaultValue={state.signatoryName}
        fault={fault.of("signatory")}
      />
      <TickBox name="acknowledged" label={sign.acknowledge} fault={fault.of("acknowledged")} />
      <FaultMessage id={fault.id}>{state.error && sign.errors[state.error]}</FaultMessage>
      <SubmitButton pendingLabel={accountCopy.sending}>{sign.submit}</SubmitButton>
    </form>
  );
}
