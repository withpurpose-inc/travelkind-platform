// A form to fill in: how far it has got, then each section to open and save by
// itself. The section to carry on with is open.
import { progressFor, sectionState, type Answers, type Form, type Stage } from "@travelkind/core";
import type { ReactNode } from "react";
import { Disclosure } from "@/ui/disclosure";
import { PADDED_PANEL } from "@/ui/surface";
import { Progress } from "@/ui/workspace/progress";
import { formsCopy } from "./copy";
import { sectionAnchor } from "./section-anchor";
import { SectionForm } from "./section-form";
import { SectionStatus } from "./section-status";
import type { SectionAction } from "./state";

type Props = Readonly<{
  form: Form;
  // What is saved.
  answers: Answers;
  // What the answers are needed for.
  stage: Stage;
  // The version of what is saved: none before the first save.
  recordVersion?: number;
  action: SectionAction;
  // What a button says while a section is on its way.
  sendingLabel: string;
  // What the app draws under the questions of a section, by its key.
  beside?: Readonly<Record<string, ReactNode>>;
}>;

export function FormSections({ form, answers, stage, beside = {}, ...sending }: Props) {
  const states = form.sections.map((each) => sectionState(each, answers, stage));
  const { done, total } = progressFor(form, answers, stage);
  // Where to carry on: the first section with questions that is not complete.
  const next = form.sections.findIndex(
    ({ fields }, at) => fields.length > 0 && states[at] !== "complete",
  );
  return (
    <>
      <Progress label={formsCopy.progress(done, total)} done={done} total={total} />
      {form.sections.map((each, at) => (
        <Disclosure
          key={each.key}
          id={sectionAnchor(each.key)}
          // What the app draws beside the questions is open too: a form sent with
          // no script comes back with the sections shut, and its answer is there.
          open={at === next || beside[each.key] !== undefined}
          summary={formsCopy.section(at + 1, each.wording.label)}
          aside={
            <>
              {/* A line of its own under the row, while the section holds
                  something unsaved, shut or open. */}
              <span className="order-last hidden basis-full text-caption font-semibold text-link group-has-[[data-unsaved]]:inline">
                {formsCopy.unsaved}
              </span>
              <SectionStatus state={states[at]} />
            </>
          }
        >
          <div className={PADDED_PANEL}>
            <SectionForm
              {...sending}
              section={each}
              answers={answers}
              stage={stage}
              formVersion={form.version}
            />
            {beside[each.key]}
          </div>
        </Disclosure>
      ))}
    </>
  );
}
