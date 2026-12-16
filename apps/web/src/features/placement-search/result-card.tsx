// One placement in the search: what and where it is, in the words of its page, and
// the way to it.
import { publicSections, referenceOf, type Form, type ListedPlacement } from "@travelkind/core";
import { hostCopy } from "@/features/host/copy";
import { titleOf } from "@/features/placements/names";
import { displayOf, openingOf } from "@/features/placements/overview";
import { publicPlacementAt } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
import { PADDED_PANEL } from "@/ui/surface";
import { searchCopy } from "./copy";

const { card } = searchCopy;

// The answer that says for how long and how much, on the card as on the page.
const COMMITMENT_FIELD = "duration";
const CHIP = "rounded-pill bg-sunken px-3 py-1 text-caption font-semibold";

export function ResultCard({
  form,
  placement,
}: Readonly<{ form: Form; placement: ListedPlacement }>) {
  const sections = publicSections(form, placement.answers);
  const { place, mode, summary } = openingOf(sections);
  const commitment = displayOf(sections, COMMITMENT_FIELD);
  const title = titleOf(placement.answers);
  return (
    <li className={`lift min-w-0 [overflow-wrap:anywhere] ${PADDED_PANEL}`}>
      <p className="text-note">
        <span className="font-semibold">{referenceOf(placement.number)}</span> ·{" "}
        {placement.host ?? hostCopy.unnamed}
      </p>
      <h2 className="mt-1 text-lead font-medium leading-heading">{title}</h2>
      {(place || mode) && (
        <p className="mt-3 flex flex-wrap gap-2">
          {place && <span className={CHIP}>{place}</span>}
          {mode && <span className={CHIP}>{mode}</span>}
        </p>
      )}
      {summary && <p className="mt-4 max-w-152.5 text-small">{summary}</p>}
      {commitment && (
        <p className="mt-3 text-small">
          <span className="font-semibold">{card.commitment}:</span> {commitment}
        </p>
      )}
      <p className="mt-5">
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
      </p>
    </li>
  );
}
