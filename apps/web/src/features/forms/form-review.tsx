// A form's answers, section by section, each shown as its type shows it.
import { entryOf, type Answers, type Form } from "@travelkind/core";
import { formsCopy } from "./copy";
import { FIELD_DISPLAYS } from "./inputs";

export function FormReview({ form, answers }: Readonly<{ form: Form; answers: Answers }>) {
  return (
    <>
      {form.sections.map(({ key, wording, fields }) => (
        <section key={key} aria-labelledby={`review-${key}`} className="mb-8">
          <h2 id={`review-${key}`} className="mb-3 text-small font-semibold">
            {wording.label}
          </h2>
          <dl className="grid gap-4">
            {fields.map(({ key: field, type, wording: words }) => {
              const answer = entryOf(answers, field);
              return (
                <div key={field}>
                  <dt className="text-note font-semibold">{words.label}</dt>
                  <dd className="text-small wrap-anywhere">
                    {answer === undefined ? formsCopy.notAnswered : FIELD_DISPLAYS[type](answer)}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      ))}
    </>
  );
}
