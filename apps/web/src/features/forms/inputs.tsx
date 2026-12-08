// What each type of field is typed into, and how its answer is shown (docs/03
// §4). Both are typed by field type, so a type added to core without one here
// fails the type check.
import { splitEntry, type Answer, type Choice, type FieldType } from "@travelkind/core";
import type { ReactNode } from "react";
import { ChoiceGroup } from "@/ui/form/choice-group";
import { TextArea } from "@/ui/form/text-area";
import { TextField } from "@/ui/form/text-field";
import { TickBox } from "@/ui/form/tick-box";
import { formsCopy } from "./copy";

// What a message or link names a field by.
export const fieldId = (key: string) => `field-${key}`;

export type InputProps = Readonly<{
  name: string;
  label: string;
  // What was last typed or saved, as the form sends it.
  value?: string;
  // Whether the answer is saved as given.
  ticked?: boolean;
  // The message that says what is wrong.
  fault?: string;
  // Help under the label.
  hint?: string;
  // An answer is needed.
  required: boolean;
  // What a choice field offers.
  options?: ReadonlyArray<Choice>;
}>;

const text = (type: "text" | "email" | "url") =>
  function TextInput({ name, label, hint, value, fault, required }: InputProps) {
    return (
      <TextField
        id={fieldId(name)}
        name={name}
        label={label}
        hint={hint}
        type={type}
        defaultValue={value}
        aria-required={required}
        autoComplete="off"
        fault={fault}
      />
    );
  };

// What can be picked: a choice no longer offered is asked again.
const choosing = (type: "radio" | "checkbox") =>
  function ChoiceInput({ name, label, hint, value, fault, required, options = [] }: InputProps) {
    return (
      <ChoiceGroup
        id={fieldId(name)}
        name={name}
        label={label}
        hint={hint}
        type={type}
        choices={options
          .filter((option) => !option.retired)
          .map((option) => ({ value: option.key, label: option.label }))}
        chosen={splitEntry(value)}
        fault={fault}
        aria-required={required}
      />
    );
  };

// A choice's words, or its key where the field no longer knows it.
const wordsOf = (options: ReadonlyArray<Choice> = [], key: string) =>
  options.find((option) => option.key === key)?.label ?? key;

export const FIELD_INPUTS: Readonly<Record<FieldType, (props: InputProps) => ReactNode>> = {
  short_text: text("text"),
  email_address: text("email"),
  web_address: text("url"),
  long_text: ({ name, label, hint, value, fault, required }) => (
    <TextArea
      id={fieldId(name)}
      name={name}
      label={label}
      hint={hint}
      defaultValue={value}
      aria-required={required}
      fault={fault}
    />
  ),
  tick_box: ({ name, label, hint, ticked, fault }) => (
    <TickBox
      id={fieldId(name)}
      name={name}
      label={label}
      hint={hint}
      defaultChecked={ticked}
      fault={fault}
    />
  ),
  choice: choosing("radio"),
  multi_choice: choosing("checkbox"),
};

type Display = (answer: Answer, options?: ReadonlyArray<Choice>) => ReactNode;

export const FIELD_DISPLAYS: Readonly<Record<FieldType, Display>> = {
  short_text: (answer) => String(answer),
  email_address: (answer) => String(answer),
  web_address: (answer) => String(answer),
  long_text: (answer) => <span className="whitespace-pre-wrap">{String(answer)}</span>,
  tick_box: (answer) => (answer === true ? formsCopy.yes : formsCopy.notAnswered),
  choice: (answer, options) => wordsOf(options, String(answer)),
  multi_choice: (answer, options) => (
    <ul className="list-disc pl-5">
      {[answer].flat().map((key) => (
        <li key={String(key)}>{wordsOf(options, String(key))}</li>
      ))}
    </ul>
  ),
};
