// A labelled box to type several lines in.
import { useId, type ComponentProps } from "react";
import { faulty } from "./fault";
import { Labelled } from "./labelled";
import { CONTROL } from "./text-field";

type Props = ComponentProps<"textarea"> &
  // `fault` names the message that says what is wrong with this field.
  Readonly<{ name: string; label: string; fault?: string }>;

export function TextArea({ id: given, name, label, fault, ...box }: Props) {
  const made = useId();
  const id = given ?? made;
  return (
    <Labelled id={id} label={label}>
      <textarea {...box} {...faulty(fault)} id={id} name={name} rows={4} className={CONTROL} />
    </Labelled>
  );
}
