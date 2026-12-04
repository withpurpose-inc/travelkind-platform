// Where something stands, in words and a colour that goes with them.
const TONES = {
  neutral: "bg-status-neutral text-status-neutral-ink",
  progress: "bg-status-progress text-status-progress-ink",
  attention: "bg-status-attention text-status-attention-ink",
  positive: "bg-status-positive text-status-positive-ink",
  negative: "bg-status-negative text-status-negative-ink",
} as const;

export type Tone = keyof typeof TONES;

export function StatusBadge({ tone, children }: Readonly<{ tone: Tone; children: string }>) {
  return (
    <span
      className={`inline-block rounded-pill px-3 py-1 text-caption font-semibold ${TONES[tone]}`}
    >
      {children}
    </span>
  );
}
