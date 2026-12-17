// A draft being filled in: how much of what is needed is there, the questions,
// and the way to throw the draft away.
import { fieldsOf, findingsFor } from "@travelkind/core";
import { SectionForm } from "@/features/forms/section-form";
import { FORM_CONTROL } from "@/features/forms/state";
import { SECONDARY_IN_ROW_STYLE } from "@/ui/action-style";
import { Disclosure } from "@/ui/disclosure";
import { PendingButton } from "@/ui/form/pending-button";
import { PADDED_PANEL } from "@/ui/surface";
import { Progress } from "@/ui/workspace/progress";
import { discardApplication, saveApplication } from "./actions";
import { applyCopy } from "./copy";
import { QuestionChanged, SENDING, type DraftProps } from "./draft";

const { editor } = applyCopy;

export function Editor({ slug, form, application, question, questionChanged }: DraftProps) {
  const { id, version, answers } = application;
  const needed = fieldsOf(form).filter(({ requiredFor }) => requiredFor === SENDING).length;
  const given = needed - findingsFor(form, answers, SENDING).length;
  return (
    <>
      <QuestionChanged question={question} questionChanged={questionChanged} />
      <Progress label={editor.progress(given, needed)} done={given} total={needed} />
      {form.sections.map((section) => (
        <section key={section.key} aria-labelledby={section.key} className={PADDED_PANEL}>
          <h2 id={section.key} className="mb-4 text-small font-semibold">
            {section.wording.label}
          </h2>
          <SectionForm
            section={section}
            answers={answers}
            stage={SENDING}
            formVersion={form.version}
            recordVersion={version}
            action={saveApplication.bind(null, slug, id)}
            asked={question}
            saveLabel={editor.save}
            sendingLabel={editor.saving}
            onward={{ label: editor.review, sendingLabel: editor.reviewing }}
          />
        </section>
      ))}
      <div className="mt-6">
        <Disclosure summary={editor.discard}>
          <form action={discardApplication.bind(null, slug, id)} className={PADDED_PANEL}>
            <input type="hidden" name={FORM_CONTROL.recordVersion} value={version} />
            <p className="mb-4 text-note">{editor.discardNote}</p>
            <PendingButton pendingLabel={editor.discarding} className={SECONDARY_IN_ROW_STYLE}>
              {editor.discardConfirm}
            </PendingButton>
          </form>
        </Disclosure>
      </div>
    </>
  );
}
