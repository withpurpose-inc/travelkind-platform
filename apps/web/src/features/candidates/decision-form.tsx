// A Host's answer to a candidate: a message, then select or not. Not selecting
// takes an explanation, which the server asks for.
"use client";

import { useActionState } from "react";
import { MessageBox } from "@/features/forms/message-box";
import { FORM_CONTROL } from "@/features/forms/state";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { FaultMessage } from "@/ui/form/fault";
import { IntentButtons } from "@/ui/form/intent-buttons";
import { PADDED_PANEL } from "@/ui/surface";
import { candidatesCopy } from "./copy";
import {
  DECISION_CONTROL,
  NOT_DECIDED,
  type Decision,
  type DecisionAction,
} from "./decision-state";

const { decision } = candidatesCopy;

type Props = Readonly<{
  action: DecisionAction;
  // Whether there is a decision to make. The form is drawn either way: with no
  // scripts, that a second decision saved nothing is said only by the page drawn
  // in answer to it, which has no form left.
  open: boolean;
  // The application as it is shown: a decision made on an older one is refused.
  recordVersion: number;
  sendingLabel: string;
}>;

export function DecisionForm({ action, open, recordVersion, sendingLabel }: Props) {
  const [state, send] = useActionState(action, NOT_DECIDED);
  const unsaved = state.stale && decision.stale[state.stale];
  if (!open) {
    return unsaved ? (
      <div className={`[&>[role=alert]]:mb-0 ${PADDED_PANEL}`}>
        <FaultMessage>{unsaved}</FaultMessage>
      </div>
    ) : null;
  }
  return (
    <div className={PADDED_PANEL}>
      <form action={send} noValidate className="grid gap-5">
        <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
        <h2 className="text-small font-semibold">{decision.title}</h2>
        <FaultMessage>{unsaved}</FaultMessage>
        <div className="grid gap-2">
          <MessageBox
            name="message"
            label={decision.message}
            hint={decision.hint}
            value={state.typed}
            problem={state.problem}
          />
        </div>
        <IntentButtons<Decision>
          name={DECISION_CONTROL.intent}
          pendingLabel={sendingLabel}
          choices={[
            { intent: "select", words: decision.select, look: ACTION_STYLE },
            { intent: "notSelect", words: decision.notSelect, look: SECONDARY_STYLE },
          ]}
        />
      </form>
    </div>
  );
}
