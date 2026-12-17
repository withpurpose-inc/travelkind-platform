// A form's answers, section by section, each shown as its type shows it.
import { askedForm, entryOf, type Answers, type Form } from "@travelkind/core";
import type { ReactNode } from "react";
import { DetailsList } from "@/ui/details-list";
import { Card } from "@/ui/workspace/card";
import { formsCopy } from "./copy";
import { FIELD_DISPLAYS } from "./inputs";

type Props = Readonly<{
  form: Form;
  answers: Answers;
  // The level of each section's heading, as a card takes it.
  level?: 2 | 3;
  // Headings in place of the sections' own, by section key: for a reader the
  // form's wording does not speak to. The questions stay as they were asked.
  titles?: Readonly<Record<string, string>>;
  // What follows each answer, such as the way back to change it.
  after?: (field: Readonly<{ key: string; label: string }>) => ReactNode;
}>;

export function FormReview({ form, answers, level, titles, after }: Props) {
  return (
    <>
      {askedForm(form).sections.map(({ key, wording, fields }) => (
        <Card key={key} title={titles?.[key] ?? wording.label} level={level}>
          <DetailsList
            details={fields.map(({ key: field, type, wording: words, options }) => {
              const answer = entryOf(answers, field);
              const shown =
                answer === undefined
                  ? formsCopy.notAnswered
                  : FIELD_DISPLAYS[type](answer, options);
              return {
                term: words.label,
                value: after ? (
                  <>
                    {shown}
                    {after({ key: field, label: words.label })}
                  </>
                ) : (
                  shown
                ),
              };
            })}
          />
        </Card>
      ))}
    </>
  );
}
