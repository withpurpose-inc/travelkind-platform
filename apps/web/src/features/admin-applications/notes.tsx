// What Admin has written about an application, for Admin alone, and the box for
// the next note. Set apart, so that it is never mistaken for something others read.
"use client";

import type { SignedNote } from "@travelkind/core";
import { useActionState } from "react";
import { MessageBox } from "@/features/forms/message-box";
import { Audience } from "@/ui/audience";
import { formatDay } from "@/ui/day";
import { DoneMessage } from "@/ui/form/done";
import { SubmitButton } from "@/ui/form/submit-button";
import { PADDED_PANEL } from "@/ui/surface";
import { adminApplicationsCopy } from "./copy";
import { NOT_NOTED, type NoteAction } from "./note-state";

const { notes: words } = adminApplicationsCopy;

type Props = Readonly<{
  action: NoteAction;
  // The latest first.
  notes: ReadonlyArray<SignedNote>;
  sendingLabel: string;
}>;

export function SupportNotes({ action, notes, sendingLabel }: Props) {
  const [state, send] = useActionState(action, NOT_NOTED);
  return (
    <section className={`grid gap-4 ${PADDED_PANEL}`}>
      <Audience tone="private">{words.only}</Audience>
      <h2 className="text-small font-semibold">{words.title}</h2>
      {notes.length === 0 ? (
        <p className="text-note">{words.none}</p>
      ) : (
        <ul className="grid gap-3">
          {notes.map(({ id, body, by, createdAt }) => (
            <li key={id} className="rounded-control bg-sunken p-3">
              <p className="text-note whitespace-pre-line">{body}</p>
              <p className="mt-1 text-caption">
                {by ?? words.unsigned} · {formatDay(createdAt)}
              </p>
            </li>
          ))}
        </ul>
      )}
      <form action={send} noValidate>
        <MessageBox
          name="note"
          label={words.label}
          hint={words.hint}
          value={state.typed}
          problem={state.problem}
        />
        <DoneMessage>{state.saved && words.saved}</DoneMessage>
        <SubmitButton pendingLabel={sendingLabel}>{words.save}</SubmitButton>
      </form>
    </section>
  );
}
