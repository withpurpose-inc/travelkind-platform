// The stages of a journey, in order: which are behind, and which is now.

export type Step = Readonly<{ title: string; state: "done" | "current" | "upcoming" }>;

const MARKS: Readonly<Record<Step["state"], string>> = {
  done: "border-status-positive bg-status-positive text-status-positive-ink",
  current: "border-action bg-action text-action-ink",
  upcoming: "border-line-strong",
};

type Props = Readonly<{
  steps: ReadonlyArray<Step>;
  // Read out after a stage that is behind, which sight is shown by its mark.
  done: string;
  // Side by side, for a short way over a form.
  across?: boolean;
}>;

export function Steps({ steps, done, across = false }: Props) {
  return (
    <ol className={across ? "flex flex-wrap gap-x-5 gap-y-3" : "grid gap-4"}>
      {steps.map(({ title, state }, at) => (
        <li
          key={title}
          aria-current={state === "current" ? "step" : undefined}
          className="flex gap-3"
        >
          <span
            aria-hidden="true"
            className={`grid size-7 shrink-0 place-items-center rounded-pill border text-caption font-semibold ${MARKS[state]}`}
          >
            {state === "done" ? "✓" : at + 1}
          </span>
          <span
            className={`min-w-0 pt-0.5 text-note ${state === "current" ? "font-semibold" : ""}`}
          >
            {title}
            {state === "done" && <span className="sr-only"> {done}</span>}
          </span>
        </li>
      ))}
    </ol>
  );
}
