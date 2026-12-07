// How much of something is done, in words and as a bar.
import { useId } from "react";

type Props = Readonly<{ label: string; done: number; total: number }>;

export function Progress({ label, done, total }: Props) {
  const id = useId();
  return (
    <div className="mb-6">
      <label htmlFor={id} className="mb-2 block text-note font-semibold">
        {label}
      </label>
      <progress id={id} value={done} max={total} className="progress-bar" />
    </div>
  );
}
