// How every box to type in looks.
export const CONTROL =
  "w-full rounded-control border border-field bg-raised px-3.5 py-3 text-small text-ink aria-invalid:border-line-danger";

// A labelled box to type in.
import { useId, type ComponentProps } from "react";
import { faulty } from "./fault";
import { hintId, Labelled } from "./labelled";

type Props = ComponentProps<"input"> &
  // `fault` names the message that says what is wrong with this field.
  Readonly<{ name: string; label: string; fault?: string; hint?: string }>;

export function TextField({ id: given, name, label, fault, hint, className, ...input }: Props) {
  const made = useId();
  const id = given ?? made;
  return (
    <Labelled id={id} label={label} hint={hint}>
      <input
        {...input}
        {...faulty(fault, hint && hintId(id))}
        id={id}
        name={name}
        className={`min-h-12 ${CONTROL} ${className ?? ""}`}
      />
    </Labelled>
  );
}
