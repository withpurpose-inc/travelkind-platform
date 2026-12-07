// A journey told to a visitor, such as how volunteering works: a card for each
// stage, joined in order by a line, across a wide screen and down a narrow one.
// For where a signed-in person has got to on theirs, see steps.tsx.
import { PADDED_PANEL } from "./surface";

type Stage = Readonly<{ marker: string; title: string; body: string }>;

// The line fills the gap before the next card, so its length is the gap's. Every
// part of it is kept from the last card, which leads to nothing.
const JOINED = [
  "not-last:after:absolute not-last:after:border-action",
  "max-wide:not-last:after:top-full max-wide:not-last:after:left-8",
  "max-wide:not-last:after:h-7 max-wide:not-last:after:border-l-3",
  "wide:not-last:after:top-10 wide:not-last:after:left-full",
  "wide:not-last:after:w-10 wide:not-last:after:border-t-3",
].join(" ");

export function JourneyCards({ stages }: Readonly<{ stages: ReadonlyArray<Stage> }>) {
  return (
    <ol className="mb-7 grid gap-7 wide:grid-cols-3 wide:gap-10">
      {stages.map(({ marker, title, body }) => (
        <li key={marker} className={`relative wrap-anywhere ${PADDED_PANEL} ${JOINED}`}>
          {/* Read out as written: an unstyled list is not numbered everywhere. */}
          <span className="inline-block rounded-pill bg-accent px-3 py-1 text-caption font-semibold text-link">
            {marker}
          </span>
          <h3 className="my-3.5 text-step font-medium leading-subheading tracking-subheading">
            {title}
          </h3>
          <p className="text-small">{body}</p>
        </li>
      ))}
    </ol>
  );
}
