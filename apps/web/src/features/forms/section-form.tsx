// One section of a form, drawn from its definition and sent by itself, so that
// each can be saved and come back to (docs/03 §4).
"use client";

import type { Answers, Problem, Section } from "@travelkind/core";
import { useActionState } from "react";
import { FaultMessage } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { PageLink } from "@/ui/page-link";
import { ACTION_STYLE } from "@/ui/action-style";
import { formsCopy } from "./copy";
import { fieldId, FIELD_INPUTS } from "./inputs";
import { FORM_CONTROL, NOTHING_SAVED, type SectionFormState } from "./state";

type Props = Readonly<{
  section: Section;
  // What is saved.
  answers: Answers;
  formVersion: number;
  // The version of what is saved: none before the first save.
  recordVersion?: number;
  action: (before: SectionFormState, form: FormData) => Promise<SectionFormState>;
  // What a button says while the section is on its way.
  sendingLabel: string;
}>;

const problemId = (key: string) => `${fieldId(key)}-problem`;

export function SectionForm({
  section,
  answers,
  formVersion,
  recordVersion,
  action,
  sendingLabel,
}: Props) {
  const [state, send] = useActionState(action, NOTHING_SAVED);
  const problems = state.problems ?? {};
  const wrong = section.fields.filter(({ key }) => Object.hasOwn(problems, key));
  const message = (problem: Problem | "required") => formsCopy.problems[problem];
  return (
    <form action={send} noValidate className="mt-4">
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
      {section.fields.map(({ key, type, wording, requiredFor }) => {
        const typed = state.entries ? state.entries[key] : undefined;
        const saved = Object.hasOwn(answers, key) ? answers[key] : undefined;
        const problem = Object.hasOwn(problems, key) ? problems[key] : undefined;
        const label = wording.prompt ?? wording.label;
        return (
          <div key={key}>
            {FIELD_INPUTS[type]({
              name: key,
              label: requiredFor === "signing" ? label : `${label} ${formsCopy.optional}`,
              hint: wording.guidance,
              value: typed ?? (typeof saved === "string" ? saved : undefined),
              ticked: state.entries ? typed !== undefined : saved === true,
              fault: problem ? problemId(key) : undefined,
              required: requiredFor === "signing",
            })}
            {problem && <FaultMessage id={problemId(key)}>{message(problem)}</FaultMessage>}
          </div>
        );
      })}
      <PendingButton
        arrow
        pendingLabel={sendingLabel}
        className={`${ACTION_STYLE} w-full text-left`}
      >
        {formsCopy.save}
      </PendingButton>
      {state.saved && (
        <p role="status" className="mt-3 text-note">
          {formsCopy.saved}
        </p>
      )}
    </form>
  );
}
