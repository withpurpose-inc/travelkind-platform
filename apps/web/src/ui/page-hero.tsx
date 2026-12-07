// How a public page opens: its label, large heading and introduction, what to do
// next, and the brand's mountains below.
import type { ReactNode } from "react";
import { Eyebrow } from "./eyebrow";
import { MountainRange } from "./mountain-range";
import { StackedLines } from "./stacked-lines";

type Props = Readonly<{
  // Above the label, such as a way back.
  before?: ReactNode;
  eyebrow: string;
  lines: ReadonlyArray<string>;
  intro: string;
  placeholder: string;
  actions: ReactNode;
  note: string;
}>;

export function PageHero({ before, eyebrow, lines, intro, placeholder, actions, note }: Props) {
  return (
    <section className="bg-sunken">
      <div className="page-column rise-in py-12 wide:pt-19 wide:pb-17">
        {before}
        <Eyebrow>{eyebrow}</Eyebrow>
        <h1 className="mb-6 max-w-215 text-hero font-medium leading-hero tracking-hero-narrow wide:tracking-hero">
          <StackedLines lines={lines} />
        </h1>
        <p className="mb-3.5 max-w-152.5 text-step wide:text-lead">{intro}</p>
        <p className="mb-7.5 text-note">{placeholder}</p>
        {actions}
        <p className="mt-5 max-w-162.5 text-caption">{note}</p>
      </div>
      <MountainRange />
    </section>
  );
}
