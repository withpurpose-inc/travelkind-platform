// What Admin does to a term in a list: change its words, retire it or bring it back.
"use client";

import type { Term } from "@travelkind/core";
import { useActionState } from "react";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { NOTHING_SENT } from "@/features/taxonomy/states";
import { QUIET_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { CONTROL } from "@/ui/form/text-field";
import { FaultMessage, useFormFault } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { changeTermStanding, renameTerm } from "../actions";

const { list, errors, pending } = taxonomyCopy.admin;

// What says which term, and as of when, so that a change from an old page is refused.
function Shown({ term }: Readonly<{ term: Term }>) {
  return (
    <>
      <input type="hidden" name="id" value={term.id} />
      <input type="hidden" name="version" value={term.version} />
    </>
  );
}

export function RenameForm({ term }: Readonly<{ term: Term }>) {
  const [state, send] = useActionState(renameTerm, NOTHING_SENT);
  const fault = useFormFault(state.problem && "label");
  const inputId = `${fault.id}-label`;
  return (
    <form action={send} noValidate className="min-w-64 whitespace-normal">
      <Shown term={term} />
      <div className="flex items-center gap-3">
        <label htmlFor={inputId} className="sr-only">
          {list.renameLabel(term.label)}
        </label>
        <input
          id={inputId}
          name="label"
          autoComplete="off"
          defaultValue={state.typed ?? term.label}
          aria-invalid={state.problem && state.problem !== "stale" ? true : undefined}
          aria-describedby={state.problem ? fault.id : undefined}
          className={`min-h-11 ${CONTROL}`}
        />
        <PendingButton className={`${SECONDARY_STYLE} whitespace-nowrap`} pendingLabel={pending}>
          {list.rename}
        </PendingButton>
      </div>
      <FaultMessage id={fault.id}>{state.problem && errors[state.problem]}</FaultMessage>
      {state.done && (
        <p role="status" className="mt-2 text-note font-semibold">
          {state.done}
        </p>
      )}
    </form>
  );
}

export function StandingForm({ term }: Readonly<{ term: Term }>) {
  const [state, send] = useActionState(changeTermStanding, NOTHING_SENT);
  const fault = useFormFault(state.problem && "label");
  const [words, label] = term.retired
    ? [list.restore, list.restoreLabel(term.label)]
    : [list.retire, list.retireLabel(term.label)];
  return (
    <form action={send} noValidate className="whitespace-normal">
      <Shown term={term} />
      <input type="hidden" name="to" value={term.retired ? "offered" : "retired"} />
      <PendingButton className={QUIET_STYLE} pendingLabel={pending} label={label}>
        {words}
      </PendingButton>
      <FaultMessage id={fault.id}>{state.problem && errors[state.problem]}</FaultMessage>
    </form>
  );
}
