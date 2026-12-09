// The button that sends a placement to TravelKind, and what it says when that was
// refused.
"use client";

import { useActionState } from "react";
import { FORM_CONTROL } from "@/features/forms/state";
import { ACTION_STYLE } from "@/ui/action-style";
import { PendingButton } from "@/ui/form/pending-button";
import { placementsCopy } from "./copy";
import { NOT_SUBMITTED, type SubmitAction } from "./submit-state";

const { preview } = placementsCopy;

type Props = Readonly<{
  action: SubmitAction;
  // The placement as it is shown: a change made since refuses the submission.
  recordVersion: number;
  // Whether answers are missing: they are listed on the page.
  incomplete: boolean;
  sendingLabel: string;
}>;

export function SubmitPlacement({ action, recordVersion, incomplete, sendingLabel }: Props) {
  const [state, send] = useActionState(action, NOT_SUBMITTED);
  return (
    <form action={send}>
      <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      {state.problem && (
        <p role="alert" className="mb-3 text-note font-semibold text-danger">
          {preview.problems[state.problem]}
        </p>
      )}
      <PendingButton
        pendingLabel={sendingLabel}
        className={`${ACTION_STYLE} w-full justify-center disabled:cursor-not-allowed disabled:opacity-60`}
        disabled={incomplete}
      >
        {preview.submit}
      </PendingButton>
    </form>
  );
}
