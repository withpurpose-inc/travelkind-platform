// What a Volunteer can still do about an application: commit, decline, withdraw
// or throw a draft away. What cannot be undone is asked twice.
"use client";

import type { MyApplication } from "@travelkind/core";
import { useActionState } from "react";
import { FORM_CONTROL } from "@/features/forms/state";
import { ACTION_STYLE, SECONDARY_IN_ROW_STYLE } from "@/ui/action-style";
import { Disclosure } from "@/ui/disclosure";
import { FaultMessage } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { PADDED_PANEL } from "@/ui/surface";
import { ANSWER_CONTROL, NOT_ANSWERED, type Answer, type AnswerAction } from "./answer-state";
import { myApplicationsCopy } from "./copy";

const { answer: words } = myApplicationsCopy;

// Each that is asked twice, in the order shown.
const CONFIRMED = [
  { intent: "decline", summary: words.decline, note: words.declineNote, yes: words.declineConfirm },
  {
    intent: "withdraw",
    summary: words.withdraw,
    note: words.withdrawNote,
    yes: words.withdrawConfirm,
  },
  { intent: "discard", summary: words.discard, note: words.discardNote, yes: words.discardConfirm },
] as const satisfies ReadonlyArray<{ intent: Answer; summary: string; note: string; yes: string }>;

type Props = Readonly<{
  action: AnswerAction;
  may: MyApplication["may"];
  // The fee setting that is shown: committing to another is refused.
  feeSettingId?: string;
  // The application as it is shown: an answer to an older one is refused.
  recordVersion: number;
}>;

export function AnswerForm({ action, may, feeSettingId, recordVersion }: Props) {
  const [state, send] = useActionState(action, NOT_ANSWERED);
  const problem = state.problem && words.problems[state.problem];
  const open = Object.values(may).some(Boolean);
  // Drawn though nothing is left to do, to say why nothing was saved.
  if (!open && !problem) return null;
  return (
    <form action={send} className="mb-4">
      <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      <input type="hidden" name={ANSWER_CONTROL.feeSetting} value={feeSettingId ?? ""} />
      {(problem || may.commit) && (
        <div className={`mb-3 grid gap-3 [&>[role=alert]]:mb-0 ${PADDED_PANEL}`}>
          <FaultMessage>{problem}</FaultMessage>
          {may.commit && (
            <>
              <h2 className="text-small font-semibold">{words.title}</h2>
              <p className="text-note">{words.commitNote}</p>
              <PendingButton
                name={ANSWER_CONTROL.intent}
                value={"commit" satisfies Answer}
                pendingLabel={words.sending}
                className={`${ACTION_STYLE} justify-center`}
              >
                {words.commit}
              </PendingButton>
            </>
          )}
        </div>
      )}
      {CONFIRMED.filter(({ intent }) => may[intent]).map(({ intent, summary, note, yes }) => (
        <Disclosure key={intent} summary={summary}>
          <div className={PADDED_PANEL}>
            <p className="mb-4 text-note">{note}</p>
            <PendingButton
              name={ANSWER_CONTROL.intent}
              value={intent}
              pendingLabel={words.sending}
              className={SECONDARY_IN_ROW_STYLE}
            >
              {yes}
            </PendingButton>
          </div>
        </Disclosure>
      ))}
    </form>
  );
}
