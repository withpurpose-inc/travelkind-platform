// Adding a term to a list: one line of words, which Admin may change later.
"use client";

import type { TaxonomyKind } from "@travelkind/core";
import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { NOTHING_SENT } from "@/features/taxonomy/states";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextField } from "@/ui/form/text-field";
import { addTerm } from "../actions";

const { add, errors } = taxonomyCopy.admin;

export function AddTermForm({ kind }: Readonly<{ kind: TaxonomyKind }>) {
  const [state, send] = useActionState(addTerm, NOTHING_SENT);
  const fault = useFormFault(state.problem && "label");
  // A new form after each term added, so that the box is empty again.
  return (
    <form action={send} noValidate key={state.done ?? "typing"}>
      <input type="hidden" name="kind" value={kind} />
      <TextField
        name="label"
        label={add.label}
        hint={add.hint}
        autoComplete="off"
        defaultValue={state.typed}
        fault={fault.of("label")}
      />
      <FaultMessage id={fault.id}>{state.problem && errors[state.problem]}</FaultMessage>
      <DoneMessage>{state.done}</DoneMessage>
      <SubmitButton pendingLabel={accountCopy.sending}>{add.submit}</SubmitButton>
    </form>
  );
}
