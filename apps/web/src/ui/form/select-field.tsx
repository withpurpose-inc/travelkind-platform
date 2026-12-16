// A labelled choice of one from a list, which is sent as the choice's key.
import { useId, type ComponentProps } from "react";
import { Labelled } from "./labelled";
import { CONTROL } from "./text-field";

type Option = Readonly<{ key: string; label: string }>;

type Props = Omit<ComponentProps<"select">, "children"> &
  Readonly<{
    name: string;
    label: string;
    // What stands for no choice, which is sent as nothing.
    none: string;
    options: ReadonlyArray<Option>;
  }>;

export function SelectField({
  id: given,
  name,
  label,
  none,
  options,
  className,
  ...select
}: Props) {
  const made = useId();
  const id = given ?? made;
  return (
    <Labelled id={id} label={label}>
      <select {...select} id={id} name={name} className={`min-h-12 ${CONTROL} ${className ?? ""}`}>
        <option value="">{none}</option>
        {options.map(({ key, label: words }) => (
          <option key={key} value={key}>
            {words}
          </option>
        ))}
      </select>
    </Labelled>
  );
}
