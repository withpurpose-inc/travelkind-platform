// One section's or one field's wording, changed on its own so that each can be
// saved and reset by itself.
"use client";

import {
  AUDIENCE_OF,
  WORDING_LIMITS,
  PARTS_OF,
  type EditableWording,
  type FormKey,
  type WordingAudience,
} from "@travelkind/core";
import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { QUIET_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { CharacterCount } from "@/ui/form/character-count";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { TextArea } from "@/ui/form/text-area";
import { TextField } from "@/ui/form/text-field";
import { StatusBadge } from "@/ui/workspace/status-badge";
import type { Tone } from "@/ui/workspace/tones";
import { wordingCopy } from "./copy";
import { WORDING_FORMS } from "./forms";
import { NOTHING_SENT, WORDING_CONTROL, WORDING_INTENT, type WordingAction } from "./states";

type Props = Readonly<{
  item: EditableWording;
  // What the section or field is called, to tell the forms apart.
  title: string;
  // Where the form is sent: each form of the app has its own.
  action: WordingAction;
}>;

// A shared label stands out from what only Hosts typing see.
const AUDIENCE_TONE = { shared: "progress", entry: "neutral" } as const satisfies Record<
  WordingAudience,
  Tone
>;

// Who sees a piece: a shared label shows wherever the answer does, and the
// rest only to whoever types the answer into this form.
const audienceLabel = (formKey: FormKey, audience: WordingAudience) =>
  audience === "shared"
    ? wordingCopy.audience.shared
    : wordingCopy.audience.entry[WORDING_FORMS[formKey].enteredBy];

const changedFrom = ({ current, defaults }: EditableWording) =>
  current.label !== defaults.label ||
  current.prompt !== defaults.prompt ||
  current.guidance !== defaults.guidance;

export function WordingForm({ item, title, action }: Props) {
  const [state, send] = useActionState(action, NOTHING_SENT);
  const fault = useFormFault(state.error);
  const { target, current, defaults, version } = item;
  const parts = PARTS_OF[target.target];
  // Nothing to reset where the wording is the default, whatever it went through.
  const changed = changedFrom(item);
  return (
    <form action={send} noValidate>
      <fieldset className="mb-6 min-w-0 rounded-card border border-line bg-raised p-5">
        <legend className="px-1 font-semibold">{title}</legend>
        <input type="hidden" name={WORDING_CONTROL.target} value={target.target} />
        <input type="hidden" name={WORDING_CONTROL.key} value={target.targetKey} />
        <input type="hidden" name={WORDING_CONTROL.version} value={version} />
        {parts.map((part) => {
          // After a change or a reset the boxes are drawn again, with the wording
          // as it now is. Otherwise what was typed stays, whatever else changed.
          const key = state.done ? `${part}-${state.done}-${version}` : part;
          const value = state.typed?.[part] ?? current[part] ?? "";
          const id = `${target.target}-${target.targetKey}-${part}`;
          const shared = {
            id,
            name: part,
            label: wordingCopy.parts[part],
            hint: defaults[part] ? wordingCopy.defaultIs(defaults[part]) : wordingCopy.noDefault,
            // What was typed comes back after a refusal: the page resets a form once it is sent.
            defaultValue: value,
            maxLength: WORDING_LIMITS[part],
            fault: state.error && state.part === part ? fault.id : undefined,
          };
          return (
            <div key={key}>
              {part === "guidance" ? <TextArea {...shared} /> : <TextField {...shared} />}
              <p className="-mt-2 mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-note">
                <StatusBadge tone={AUDIENCE_TONE[AUDIENCE_OF[part]]}>
                  {audienceLabel(target.formKey, AUDIENCE_OF[part])}
                </StatusBadge>
                <CharacterCount
                  of={id}
                  initial={value.length}
                  say={(typed) => wordingCopy.count(typed, WORDING_LIMITS[part])}
                />
              </p>
            </div>
          );
        })}
        <FaultMessage id={fault.id}>{state.error && wordingCopy.errors[state.error]}</FaultMessage>
        <DoneMessage>{state.done && wordingCopy.done[state.done]}</DoneMessage>
        {changed && <p className="mb-4 text-note">{wordingCopy.changed}</p>}
        <div className="flex flex-wrap items-center gap-6">
          <PendingButton
            name={WORDING_CONTROL.intent}
            value={WORDING_INTENT.save}
            pendingLabel={accountCopy.sending}
            className={SECONDARY_STYLE}
          >
            {wordingCopy.save}
          </PendingButton>
          {changed && (
            <PendingButton
              name={WORDING_CONTROL.intent}
              value={WORDING_INTENT.reset}
              pendingLabel={accountCopy.sending}
              className={QUIET_STYLE}
            >
              {wordingCopy.reset}
            </PendingButton>
          )}
        </div>
      </fieldset>
    </form>
  );
}
