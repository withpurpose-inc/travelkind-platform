// A person's own name: added, changed, or removed by leaving it blank.
"use client";

import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { NO_NAME_SENT } from "@/features/account/form-state";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextField } from "@/ui/form/text-field";
import { saveOwnName } from "../actions";

const copy = accountCopy.own;

type Props = Readonly<{ name?: string; version: number }>;

export function NameForm({ name = "", version }: Props) {
  const [state, send] = useActionState(saveOwnName, NO_NAME_SENT);
  const fault = useFormFault(state.error);
  return (
    <form action={send}>
      <input type="hidden" name="version" value={version} />
      <TextField
        name="name"
        label={copy.nameLabel}
        autoComplete="name"
        defaultValue={state.typed ?? name}
        fault={state.error && fault.id}
      />
      <FaultMessage id={fault.id}>{state.error && copy.nameErrors[state.error]}</FaultMessage>
      <DoneMessage>{state.saved && copy.nameSaved}</DoneMessage>
      <SubmitButton pendingLabel={accountCopy.sending}>{copy.saveName}</SubmitButton>
    </form>
  );
}
