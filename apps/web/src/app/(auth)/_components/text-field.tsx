// A labelled box to type in.
import { useId, type ComponentProps } from "react";
import { faulty } from "./form-message";

type Props = Omit<ComponentProps<"input">, "id"> &
  // `fault` names the message that says what is wrong with this field.
  Readonly<{ name: string; label: string; fault?: string }>;

export function TextField({ name, label, fault, ...input }: Props) {
  const id = useId();
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-3 block text-note font-semibold">
        {label}
      </label>
      <input
        {...input}
        {...faulty(fault)}
        id={id}
        name={name}
        className="min-h-12 w-full rounded-control border border-field bg-raised px-3.5 py-3 text-small text-ink aria-invalid:border-line-danger"
      />
    </div>
  );
}
