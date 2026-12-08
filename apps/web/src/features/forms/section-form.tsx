// One section of a form, drawn from its definition and sent by itself, so that
// each can be saved and come back to (docs/03 §4).
"use client";

import {
  joinEntries,
  type Answer,
  type Answers,
  type Problem,
  type Section,
  type Stage,
} from "@travelkind/core";
import { useActionState } from "react";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { useUnsaved } from "@/ui/form/use-unsaved";
import { PageLink } from "@/ui/page-link";
import { ACTION_STYLE } from "@/ui/action-style";
import { formsCopy } from "./copy";
import { fieldId, FIELD_INPUTS } from "./inputs";
import { FORM_CONTROL, NOTHING_SAVED, type SectionAction } from "./state";

type Props = Readonly<{
  section: Section;
  // What is saved.
  answers: Answers;
  // What the answers are needed for: those it needs are not marked optional.
  stage: Stage;
  formVersion: number;
  // The version of what is saved: none before the first save.
  recordVersion?: number;
  action: SectionAction;
  // What a button says while the section is on its way.
  sendingLabel: string;
}>;

const problemId = (key: string) => `${fieldId(key)}-problem`;

// A saved answer as the form would send it. A tick is drawn from the answer
// itself.
const entryFor = (answer: Answer | undefined) => {
  if (typeof answer === "string") return answer;
  return typeof answer === "object" ? joinEntries(answer) : undefined;
};

export function SectionForm({
  section,
  answers,
  stage,
  formVersion,
  recordVersion,
  action,
  sendingLabel,
}: Props) {
  const [state, send] = useActionState(action, NOTHING_SAVED);
  const { unsaved, onChange } = useUnsaved(state, !state.problems && !state.stale);
  const problems = state.problems ?? {};
  const wrong = section.fields.filter(({ key }) => Object.hasOwn(problems, key));
  const message = (problem: Problem | "required") => formsCopy.problems[problem];
  return (
    <form action={send} onChange={onChange} data-unsaved={unsaved || undefined} noValidate>
      <input type="hidden" name={FORM_CONTROL.section} value={section.key} />
      <input type="hidden" name={FORM_CONTROL.formVersion} value={formVersion} />
      {recordVersion !== undefined && (
        <input type="hidden" name={FORM_CONTROL.recordVersion} value={recordVersion} />
      )}
      {state.stale && (
        <p role="alert" className="mb-4 text-note font-semibold text-danger">
          {formsCopy.stale[state.stale]}
        </p>
      )}
      {wrong.length > 0 && (
        <div role="alert" className="mb-4 rounded-control border border-line-danger p-4">
          <p className="mb-2 text-note font-semibold text-danger">{formsCopy.summary}</p>
          <ul className="list-disc pl-5 text-note">
            {wrong.map(({ key, wording }) => (
              <li key={key}>
                <PageLink href={`#${fieldId(key)}`} className="text-link underline">
                  {wording.label}
                </PageLink>
                : {message(problems[key])}
              </li>
            ))}
          </ul>
        </div>
      )}
      {section.wording.guidance && <p className="mb-4 text-note">{section.wording.guidance}</p>}
      {section.fields.map(({ key, type, wording, requiredFor, options }) => {
        const typed = state.entries ? state.entries[key] : undefined;
        const saved = Object.hasOwn(answers, key) ? answers[key] : undefined;
        const problem = Object.hasOwn(problems, key) ? problems[key] : undefined;
        const label = wording.prompt ?? wording.label;
        return (
          <div key={key}>
            {FIELD_INPUTS[type]({
              name: key,
              label: requiredFor === stage ? label : `${label} ${formsCopy.optional}`,
              hint: wording.guidance,
              value: typed ?? entryFor(saved),
              options,
              ticked: state.entries ? typed !== undefined : saved === true,
              fault: problem ? problemId(key) : undefined,
              required: requiredFor === stage,
            })}
            {problem && <FaultMessage id={problemId(key)}>{message(problem)}</FaultMessage>}
          </div>
        );
      })}
      {unsaved && <p className="mb-4 text-note font-semibold">{formsCopy.unsaved}</p>}
      <DoneMessage>{!unsaved && state.saved && formsCopy.saved}</DoneMessage>
      <PendingButton
        arrow
        pendingLabel={sendingLabel}
        className={`${ACTION_STYLE} w-full text-left`}
      >
        {formsCopy.save}
      </PendingButton>
    </form>
  );
}
