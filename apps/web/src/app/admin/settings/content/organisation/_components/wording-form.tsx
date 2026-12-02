// One section's or one field's wording, changed on its own so that each can be
// saved and reset by itself.
"use client";

import { WORDING_LIMITS, PARTS_OF, type EditableWording } from "@travelkind/core";
import { useActionState } from "react";
import { accountCopy } from "@/features/account/copy";
import { wordingCopy } from "@/features/wording/copy";
import { NOTHING_SENT, WORDING_CONTROL, WORDING_INTENT } from "@/features/wording/states";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { TextArea } from "@/ui/form/text-area";
import { TextField } from "@/ui/form/text-field";
import { sendOrganisationWording } from "../actions";

type Props = Readonly<{
  item: EditableWording;
  // What the section or field is called, to tell the forms apart.
  title: string;
}>;

const changedFrom = ({ current, defaults }: EditableWording) =>
  current.label !== defaults.label ||
  current.prompt !== defaults.prompt ||
  current.guidance !== defaults.guidance;

export function WordingForm({ item, title }: Props) {
  const [state, send] = useActionState(sendOrganisationWording, NOTHING_SENT);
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
          const shared = {
            name: part,
            label: wordingCopy.parts[part],
            hint: defaults[part] ? wordingCopy.defaultIs(defaults[part]) : wordingCopy.noDefault,
            // What was typed comes back after a refusal: the page resets a form once it is sent.
            defaultValue: state.typed?.[part] ?? current[part] ?? "",
            maxLength: WORDING_LIMITS[part],
            fault: state.error && state.part === part ? fault.id : undefined,
          };
          return part === "guidance" ? (
            <TextArea key={key} {...shared} />
          ) : (
            <TextField key={key} {...shared} />
          );
        })}
        <FaultMessage id={fault.id}>{state.error && wordingCopy.errors[state.error]}</FaultMessage>
        {state.done && (
          <p role="status" className="mb-4 text-note">
            {wordingCopy.done[state.done]}
          </p>
        )}
        {changed && <p className="mb-4 text-note">{wordingCopy.changed}</p>}
        <div className="flex flex-wrap items-center gap-6">
          <PendingButton
            name={WORDING_CONTROL.intent}
            value={WORDING_INTENT.save}
            pendingLabel={accountCopy.sending}
            className="tap-target rounded-control border border-field px-5 font-semibold"
          >
            {wordingCopy.save}
          </PendingButton>
          {changed && (
            <PendingButton
              name={WORDING_CONTROL.intent}
              value={WORDING_INTENT.reset}
              pendingLabel={accountCopy.sending}
              className="tap-target text-small text-link underline"
            >
              {wordingCopy.reset}
            </PendingButton>
          )}
        </div>
      </fieldset>
    </form>
  );
}
