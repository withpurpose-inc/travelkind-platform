// A form's answers, section by section, each shown as its type shows it.
import { askedForm, entryOf, type Answers, type Form } from "@travelkind/core";
import { DetailsList } from "@/ui/details-list";
import { Card } from "@/ui/workspace/card";
import { formsCopy } from "./copy";
import { FIELD_DISPLAYS } from "./inputs";

type Props = Readonly<{
  form: Form;
  answers: Answers;
  // The level of each section's heading, as a card takes it.
  level?: 2 | 3;
}>;

export function FormReview({ form, answers, level }: Props) {
  return (
    <>
      {askedForm(form).sections.map(({ key, wording, fields }) => (
        <Card key={key} title={wording.label} level={level}>
          <DetailsList
            details={fields.map(({ key: field, type, wording: words, options }) => {
              const answer = entryOf(answers, field);
              return {
                term: words.label,
                value:
                  answer === undefined
                    ? formsCopy.notAnswered
                    : FIELD_DISPLAYS[type](answer, options),
              };
            })}
          />
        </Card>
      ))}
    </>
  );
}
