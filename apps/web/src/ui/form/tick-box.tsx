// A labelled box to tick.
import { useId, type ComponentProps } from "react";
import { faulty } from "./fault";

type Props = Omit<ComponentProps<"input">, "type"> &
  // `fault` names the message that says what is wrong with this field.
  Readonly<{ name: string; label: string; fault?: string }>;

export function TickBox({ id: given, name, label, fault, ...box }: Props) {
  const made = useId();
  const id = given ?? made;
  return (
    <div className="mb-4 flex items-start gap-3">
      <input
        {...box}
        {...faulty(fault)}
        id={id}
        name={name}
        type="checkbox"
        className="mt-1 size-5 shrink-0 aria-invalid:outline aria-invalid:outline-2 aria-invalid:outline-line-danger"
      />
      <label htmlFor={id} className="text-small">
        {label}
      </label>
    </div>
  );
}
