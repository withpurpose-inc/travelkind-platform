// Choices to pick from, under one name: one of them, or as many as apply.
import type { ComponentProps } from "react";
import { faulty } from "./fault";
import { Hint, hintId, labelStyle } from "./labelled";

type Props = Readonly<{
  // What a message or link names the group by: its first choice has it.
  id: string;
  name: string;
  label: string;
  type: "radio" | "checkbox";
  choices: ReadonlyArray<Readonly<{ value: string; label: string }>>;
  chosen: ReadonlyArray<string>;
  fault?: string;
  hint?: string;
}> &
  Pick<ComponentProps<"input">, "aria-required">;

export function ChoiceGroup({
  id,
  name,
  label,
  type,
  choices,
  chosen,
  fault,
  hint,
  "aria-required": required,
}: Props) {
  // One of several is a group a screen reader can say is required.
  const single = type === "radio";
  return (
    <fieldset
      className="mb-4 min-w-0"
      role={single ? "radiogroup" : undefined}
      aria-labelledby={`${id}-label`}
      aria-required={single ? required : undefined}
    >
      <legend id={`${id}-label`} className={labelStyle(hint)}>
        {label}
      </legend>
      <Hint id={id}>{hint}</Hint>
      {/* Sent even when nothing is picked, so that picking nothing is an answer. */}
      <input type="hidden" name={name} value="" />
      <div className="flex flex-wrap gap-2">
        {choices.map((choice, at) => (
          <label
            key={choice.value}
            className="tap-target flex cursor-pointer items-center gap-3 rounded-control border border-field bg-raised px-4 py-2.5 text-small hover:bg-sunken has-checked:border-link has-checked:bg-sunken has-checked:font-semibold has-aria-invalid:border-line-danger motion-safe:transition-colors"
          >
            <input
              {...faulty(fault, hint && hintId(id))}
              id={at === 0 ? id : undefined}
              type={type}
              name={name}
              value={choice.value}
              defaultChecked={chosen.includes(choice.value)}
              className="size-5 shrink-0 accent-link"
            />
            <span className="min-w-0">{choice.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
