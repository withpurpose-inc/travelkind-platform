// A labelled box to tick.
import { useId, type ComponentProps } from "react";
import { faulty } from "./fault";
import { hintId } from "./labelled";

type Props = Omit<ComponentProps<"input">, "type"> &
  // `fault` names the message that says what is wrong with this field.
  Readonly<{ name: string; label: string; fault?: string; hint?: string }>;

export function TickBox({ id: given, name, label, fault, hint, ...box }: Props) {
  const made = useId();
  const id = given ?? made;
  return (
    <div className="mb-4 flex items-start gap-3">
      <input
        {...box}
        {...faulty(fault, hint && hintId(id))}
        id={id}
        name={name}
        type="checkbox"
        className="mt-1 size-5 shrink-0 aria-invalid:outline aria-invalid:outline-2 aria-invalid:outline-line-danger"
      />
      <div>
        <label htmlFor={id} className="text-small">
          {label}
        </label>
        {hint && (
          <p id={hintId(id)} className="mt-1 text-note">
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}
