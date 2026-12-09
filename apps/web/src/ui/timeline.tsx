// What happened, newest first, each with when.
import { formatMoment } from "./day";

export type TimelineEntry = Readonly<{ title: string; at: Date }>;

export function Timeline({ entries }: Readonly<{ entries: ReadonlyArray<TimelineEntry> }>) {
  return (
    <ol className="grid">
      {entries.map(({ title, at }, place) => (
        <li key={place} className="relative flex gap-4 pb-5 last:pb-0">
          {/* The line that joins each moment to the next. */}
          {place < entries.length - 1 && (
            <span aria-hidden="true" className="absolute top-4 bottom-0 left-1.25 w-px bg-line" />
          )}
          <span
            aria-hidden="true"
            className="relative mt-1.5 size-2.75 shrink-0 rounded-pill border-2 border-action bg-raised"
          />
          <div className="min-w-0">
            <p className="text-small font-semibold">{title}</p>
            <time dateTime={at.toISOString()} className="text-caption">
              {formatMoment(at)}
            </time>
          </div>
        </li>
      ))}
    </ol>
  );
}
