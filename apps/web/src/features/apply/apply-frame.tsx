// What every step of applying is set in: the way back, which placement it is for,
// that applying is free, and how far along they are.
import { publicSections, type Form, type PublicPlacement } from "@travelkind/core";
import type { ReactNode } from "react";
import { hostCopy } from "@/features/host/copy";
import { PlaceChips, ReferenceLine } from "@/features/placements/identity";
import { titleOf } from "@/features/placements/names";
import { openingOf } from "@/features/placements/overview";
import { publicPlacementAt } from "@/features/site/routes";
import { BackLink } from "@/ui/back-link";
import { Steps } from "@/ui/steps";
import { PADDED_PANEL } from "@/ui/surface";
import { NarrowPage } from "@/ui/workspace/narrow-page";
import { applyCopy } from "./copy";

const { steps } = applyCopy;
const ORDER = ["explain", "answer", "review", "sent"] as const;

type ApplyStep = (typeof ORDER)[number];

type Props = Readonly<{
  step: ApplyStep;
  // The placement's own form, which says what of it is public.
  form: Form;
  placement: PublicPlacement;
  children: ReactNode;
}>;

export function ApplyFrame({ step, form, placement, children }: Props) {
  const { slug, number, answers, host } = placement;
  const { place, mode } = openingOf(publicSections(form, answers));
  const at = ORDER.indexOf(step);
  return (
    <NarrowPage>
      <BackLink href={publicPlacementAt(slug)}>{applyCopy.back}</BackLink>
      <h1 className="rise-in mb-5 text-heading font-medium leading-heading tracking-heading">
        {applyCopy.title}
      </h1>
      <section aria-labelledby="applying-to" className={`mb-5 ${PADDED_PANEL}`}>
        <h2 id="applying-to" className="text-small font-semibold">
          {titleOf(answers)}
        </h2>
        <ReferenceLine number={number} host={host ?? hostCopy.unnamed} className="mt-1" />
        <PlaceChips place={place} mode={mode} className="mt-3" />
        <p className="mt-3 text-note">{applyCopy.free}</p>
      </section>
      <nav aria-label={steps.label} className="mb-6">
        <Steps
          across
          done={steps.done}
          steps={ORDER.map((each, index) => ({
            title: steps[each],
            state: index < at ? "done" : index === at ? "current" : "upcoming",
          }))}
        />
      </nav>
      {children}
    </NarrowPage>
  );
}
