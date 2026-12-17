// The button that sends a record on once it is looked over, and what it says when
// that was refused.
"use client";

import { useActionState } from "react";
import { ACTION_STYLE } from "@/ui/action-style";
import { FaultMessage } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { FORM_CONTROL, type SubmitAction, type SubmitState } from "./state";

type Props<Problem extends string> = Readonly<{
  action: SubmitAction<Problem>;
  // The record as it is shown: a change made since refuses the sending.
  recordVersion: number;
  // What each refusal says.
  problems: Readonly<Record<Problem, string>>;
  label: string;
  sendingLabel: string;
  // Not yet to be sent: the page says why.
  disabled: boolean;
}>;

export function SubmitRecord<Problem extends string>({
  action,
  recordVersion,
  problems,
  label,
  sendingLabel,
  disabled,
}: Props<Problem>) {
  const nothing: SubmitState<Problem> = {};
  const [state, send] = useActionState(action, nothing);
  return (
    <form action={send}>
      <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      <FaultMessage>{state.problem && problems[state.problem]}</FaultMessage>
      <PendingButton
        pendingLabel={sendingLabel}
        className={`${ACTION_STYLE} w-full justify-center disabled:cursor-not-allowed disabled:opacity-60`}
        disabled={disabled}
      >
        {label}
      </PendingButton>
    </form>
  );
}
