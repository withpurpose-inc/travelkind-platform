// The colour families of status, in the words of the tokens: one list for what is
// said of a record (a badge) and what is said of a page (a banner).
export const TONES = {
  neutral: "bg-status-neutral text-status-neutral-ink",
  progress: "bg-status-progress text-status-progress-ink",
  attention: "bg-status-attention text-status-attention-ink",
  positive: "bg-status-positive text-status-positive-ink",
  negative: "bg-status-negative text-status-negative-ink",
} as const;

export type Tone = keyof typeof TONES;
