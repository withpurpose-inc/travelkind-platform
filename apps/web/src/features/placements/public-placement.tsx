// A published placement as anyone reads it: the shared view, with the fee panel
// that says how applying works, and a way back to the search.
import type { Form, PublicPlacement } from "@travelkind/core";
import { routes } from "@/features/site/routes";
import { BackLink } from "@/ui/back-link";
import { formatDay } from "@/ui/day";
import { hostCopy } from "@/features/host/copy";
import { placementsCopy } from "./copy";
import { PlacementView } from "./placement-view";

const { public: words } = placementsCopy;

type Props = Readonly<{ form: Form; placement: PublicPlacement; feeNote: string }>;

export function PublicPlacementPage({ form, placement, feeNote }: Props) {
  const { number, answers, host, publishedAt, pictures } = placement;
  return (
    <PlacementView
      form={form}
      answers={answers}
      number={number}
      host={host ?? hostCopy.unnamed}
      feeNote={feeNote}
      pictures={pictures}
      top={<BackLink href={routes.placements}>{words.back}</BackLink>}
      notice={
        publishedAt && (
          <p className="mb-6 text-note">
            <span className="font-semibold">{words.published}</span> ·{" "}
            <time dateTime={publishedAt.toISOString()}>{formatDay(publishedAt)}</time>
          </p>
        )
      }
    />
  );
}
