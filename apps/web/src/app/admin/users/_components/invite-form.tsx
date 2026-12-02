// Inviting an Admin by email address.
"use client";

import { useActionState } from "react";
import { NOTHING_INVITED } from "@/features/invitations/form-state";
import { invitationsCopy } from "@/features/invitations/copy";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { SubmitButton } from "@/ui/form/submit-button";
import { TextField } from "@/ui/form/text-field";
import { accountCopy } from "@/features/account/copy";
import { inviteAnAdmin } from "../actions";

const { invite, errors } = invitationsCopy;

export function InviteForm() {
  const [state, send] = useActionState(inviteAnAdmin, NOTHING_INVITED);
  const fault = useFormFault(state.error);
  return (
    <form action={send}>
      <p className="mb-6 text-small">{invite.body}</p>
      <TextField
        key={state.invited}
        name="email"
        type="email"
        label={invite.label}
        required
        autoComplete="off"
        defaultValue={state.email}
        fault={state.error === "email" ? fault.id : undefined}
      />
      <FaultMessage id={fault.id}>{state.error && errors[state.error]}</FaultMessage>
      {state.invited && (
        <p role="status" className="mb-4 text-note">
          {invite.sent(state.invited)}
        </p>
      )}
      <SubmitButton pendingLabel={accountCopy.sending}>{invite.submit}</SubmitButton>
    </form>
  );
}
