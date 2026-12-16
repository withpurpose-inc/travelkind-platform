// One placement in a list, such as the search: what and where it is, in the words
// of its page, the way to it and what else can be done with it.
import { publicSections, type Form, type ListedPlacement } from "@travelkind/core";
import type { ReactNode } from "react";
import { hostCopy } from "@/features/host/copy";
import { publicPlacementAt } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { placementsCopy } from "./copy";
import { PlaceChips, ReferenceLine } from "./identity";
import { titleOf } from "./names";
import { displayOf, openingOf } from "./overview";

const { card } = placementsCopy;

// The answer that says for how long and how much, on the card as on the page.
const COMMITMENT_FIELD = "duration";

type Props = Readonly<{ form: Form; placement: ListedPlacement; actions?: ReactNode }>;

export function PlacementCard({ form, placement, actions }: Props) {
  const sections = publicSections(form, placement.answers);
  const { place, mode, summary } = openingOf(sections);
  const commitment = displayOf(sections, COMMITMENT_FIELD);
  const title = titleOf(placement.answers);
  return (
    <li className={`lift min-w-0 [overflow-wrap:anywhere] ${PADDED_PANEL}`}>
      <ReferenceLine number={placement.number} host={placement.host ?? hostCopy.unnamed} />
      <h2 className="mt-1 text-lead font-medium leading-heading">{title}</h2>
      <PlaceChips place={place} mode={mode} className="mt-3" />
      {summary && <p className="mt-4 max-w-152.5 text-small">{summary}</p>}
      {commitment && (
        <p className="mt-3 text-small">
          <span className="font-semibold">{card.commitment}:</span> {commitment}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <PageLink
          href={publicPlacementAt(placement.slug)}
          prefetch={false}
          // Told apart from the same words on the other cards, and starting with what is shown.
          aria-label={`${card.view}: ${title}`}
          className="tap-target gap-2 rounded-control border border-action bg-action px-5 text-small font-semibold text-action-ink hover:bg-action-hover"
        >
          {card.view}
          <span aria-hidden="true">→</span>
        </PageLink>
        {actions}
      </div>
    </li>
  );
}
