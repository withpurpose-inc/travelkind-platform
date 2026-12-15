// Where something stands, in words and a colour that goes with them.
import { TONES, type Tone } from "./tones";

export function StatusBadge({ tone, children }: Readonly<{ tone: Tone; children: string }>) {
  return (
    <span
      className={`inline-block rounded-pill px-3 py-1 text-caption font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
