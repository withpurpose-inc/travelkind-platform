import { Eyebrow } from "./eyebrow";
import { StackedLines } from "./stacked-lines";

// The small label and the large first-level heading that open a page.
export function HeroTitle({
  eyebrow,
  lines,
}: Readonly<{ eyebrow: string; lines: ReadonlyArray<string> }>) {
  return (
    <>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h1 className="mb-6 max-w-215 text-hero font-medium leading-hero tracking-hero-narrow wide:tracking-hero">
        <StackedLines lines={lines} />
      </h1>
    </>
  );
}
