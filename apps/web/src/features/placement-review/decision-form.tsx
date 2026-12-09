// What an Admin decides about a submitted placement: a note kept to themselves, a
// message to the Host, and the way to leave it, ask for changes or approve it.
"use client";

import { useActionState, type ReactNode } from "react";
import { formsCopy } from "@/features/forms/copy";
import { fieldId, FIELD_INPUTS } from "@/features/forms/inputs";
import { FORM_CONTROL } from "@/features/forms/state";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { reviewCopy } from "./copy";
import {
  NOT_REVIEWED,
  REVIEW_CONTROL,
  type ReviewAction,
  type ReviewIntent,
} from "./decision-state";

const { review } = reviewCopy;

type Props = Readonly<{
  action: ReviewAction;
  // The placement as it is shown: a decision made on an older one is refused.
  recordVersion: number;
  // What was saved before.
  saved: Readonly<{ message?: string; note?: string }>;
  sendingLabel: string;
}>;

// Who reads a box, said beside it: what is written to be kept apart is told apart.
function Audience({
  tone,
  children,
}: Readonly<{ tone: "private" | "shared"; children: ReactNode }>) {
  const look =
    tone === "private" ? "bg-status-attention text-status-attention-ink" : "bg-accent text-link";
  return (
    <span className={`rounded-pill px-2.5 py-0.5 text-caption font-semibold ${look}`}>
      {children}
    </span>
  );
}

const problemId = (name: string) => `${fieldId(name)}-problem`;

export function DecisionForm({ action, recordVersion, saved, sendingLabel }: Props) {
  const [state, send] = useActionState(action, NOT_REVIEWED);
  const problems = state.problems ?? {};
  const box = (name: "note" | "message", label: string, hint: string) => {
    const problem = problems[name];
    return (
      <>
        {FIELD_INPUTS.long_text({
          name,
          label,
          hint,
          value: state.typed ? state.typed[name] : saved[name],
          fault: problem ? problemId(name) : undefined,
          required: false,
        })}
        {problem && <FaultMessage id={problemId(name)}>{formsCopy.problems[problem]}</FaultMessage>}
      </>
    );
  };
  const button = (intent: ReviewIntent, words: string, style: string) => (
    <PendingButton
      name={REVIEW_CONTROL.intent}
      value={intent}
      pendingLabel={sendingLabel}
      className={`${style} justify-center`}
    >
      {words}
    </PendingButton>
  );
  return (
    <form action={send} noValidate className="grid gap-5">
      <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      <h2 className="text-small font-semibold">{review.assessment}</h2>
      {state.stale && (
        <p role="alert" className="text-note font-semibold text-danger">
          {review.stale[state.stale]}
        </p>
      )}
      {state.unpublished && (
        <p role="alert" className="text-note font-semibold text-danger">
          {review.unpublished[state.unpublished]}
        </p>
      )}
      <div className="grid gap-2 rounded-control bg-sunken p-4">
        <Audience tone="private">{review.noteOnly}</Audience>
        {box("note", review.note, review.noteHint)}
      </div>
      <div className="grid gap-2">
        <Audience tone="shared">{review.messageSeen}</Audience>
        {box("message", review.message, review.messageHint)}
      </div>
      <DoneMessage>{state.saved && review.saved}</DoneMessage>
      <div className="grid gap-3">
        {button("approve", review.approve, ACTION_STYLE)}
        {button("changes", review.requestChanges, SECONDARY_STYLE)}
        {button("note", review.saveNote, SECONDARY_STYLE)}
      </div>
    </form>
  );
}
