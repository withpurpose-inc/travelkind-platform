// A draft looked over before it is sent: each answer with the way back to change
// it, and the button that sends it.
import { findingsFor } from "@travelkind/core";
import { FormReview } from "@/features/forms/form-review";
import { fieldId } from "@/features/forms/inputs";
import { SubmitRecord } from "@/features/forms/submit-record";
import { applyAt } from "@/features/site/routes";
import { SECONDARY_IN_ROW_STYLE } from "@/ui/action-style";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { submitApplication } from "./actions";
import { applyCopy } from "./copy";
import { QuestionChanged, SENDING, type DraftProps } from "./draft";

const { review } = applyCopy;

export function Review({ slug, form, application, question, questionChanged }: DraftProps) {
  const { id, version, answers } = application;
  const incomplete = findingsFor(form, answers, SENDING).length > 0;
  return (
    <>
      <QuestionChanged question={question} questionChanged={questionChanged} />
      <h2 className="mb-2 text-small font-semibold">{review.heading}</h2>
      <p className="mb-5 text-note">{review.intro}</p>
      <FormReview
        form={form}
        answers={answers}
        level={3}
        after={({ key, label }) => (
          <PageLink
            href={`${applyAt(slug)}#${fieldId(key)}`}
            aria-label={review.changeOf(label)}
            className="tap-target ml-3 text-note text-link underline"
          >
            {review.change}
          </PageLink>
        )}
      />
      <div className={`grid gap-3 ${PADDED_PANEL}`}>
        {incomplete && <p className="text-note font-semibold">{review.incomplete}</p>}
        <SubmitRecord
          action={submitApplication.bind(null, slug, id)}
          recordVersion={version}
          problems={review.problems}
          label={review.submit}
          sendingLabel={review.submitting}
          disabled={incomplete || questionChanged}
        />
        <PageLink href={applyAt(slug)} className={SECONDARY_IN_ROW_STYLE}>
          {review.edit}
        </PageLink>
      </div>
    </>
  );
}
