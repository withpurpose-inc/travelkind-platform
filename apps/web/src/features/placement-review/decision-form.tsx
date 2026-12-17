// What an Admin decides about a submitted placement: a note kept to themselves, a
// message to the Host, and the way to leave it, ask for changes or approve it.
"use client";

import { useActionState, type ReactNode } from "react";
import { MessageBox } from "@/features/forms/message-box";
import { FORM_CONTROL } from "@/features/forms/state";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage } from "@/ui/form/fault";
import { IntentButtons } from "@/ui/form/intent-buttons";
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

export function DecisionForm({ action, recordVersion, saved, sendingLabel }: Props) {
  const [state, send] = useActionState(action, NOT_REVIEWED);
  const problems = state.problems ?? {};
  const box = (name: "note" | "message", label: string, hint: string) => (
    <MessageBox
      name={name}
      label={label}
      hint={hint}
      value={state.typed ? state.typed[name] : saved[name]}
      problem={problems[name]}
    />
  );
  return (
    <form action={send} noValidate className="grid gap-5">
      <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      <h2 className="text-small font-semibold">{review.assessment}</h2>
      <FaultMessage>{state.stale && review.stale[state.stale]}</FaultMessage>
      <FaultMessage>{state.unpublished && review.unpublished[state.unpublished]}</FaultMessage>
      <div className="grid gap-2 rounded-control bg-sunken p-4">
        <Audience tone="private">{review.noteOnly}</Audience>
        {box("note", review.note, review.noteHint)}
      </div>
      <div className="grid gap-2">
        <Audience tone="shared">{review.messageSeen}</Audience>
        {box("message", review.message, review.messageHint)}
      </div>
      <DoneMessage>{state.saved && review.saved}</DoneMessage>
      <IntentButtons<ReviewIntent>
        name={REVIEW_CONTROL.intent}
        pendingLabel={sendingLabel}
        choices={[
          { intent: "approve", words: review.approve, look: ACTION_STYLE },
          { intent: "changes", words: review.requestChanges, look: SECONDARY_STYLE },
          { intent: "note", words: review.saveNote, look: SECONDARY_STYLE },
        ]}
      />
    </form>
  );
}
