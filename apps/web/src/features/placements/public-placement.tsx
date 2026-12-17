// A published placement as anyone reads it: the shared view, with the fee panel
// that says how applying works, and a way back to the search.
import type { Form, PublicPlacement } from "@travelkind/core";
import { ApplyControl } from "@/features/apply/apply-control";
import type { Applying } from "@/features/apply/applying";
import { hostCopy } from "@/features/host/copy";
import { SaveControl } from "@/features/saved/save-control";
import type { Saving } from "@/features/saved/saving";
import { routes } from "@/features/site/routes";
import { BackLink } from "@/ui/back-link";
import { formatDay } from "@/ui/day";
import { placementsCopy } from "./copy";
import { titleOf } from "./names";
import { PlacementView } from "./placement-view";

const { public: words } = placementsCopy;

type Props = Readonly<{
  form: Form;
  placement: PublicPlacement;
  feeNote: string;
  // What the one asking may do about saving it, and about applying: nothing for
  // some.
  saving?: Saving;
  applying?: Applying;
}>;

export function PublicPlacementPage({ form, placement, feeNote, saving, applying }: Props) {
  const { slug, number, answers, host, publishedAt, pictures } = placement;
  return (
    <PlacementView
      form={form}
      answers={answers}
      number={number}
      host={host ?? hostCopy.unnamed}
      feeNote={feeNote}
      apply={applying ? <ApplyControl slug={slug} applying={applying} /> : null}
      save={saving ? <SaveControl slug={slug} of={titleOf(answers)} saving={saving} full /> : null}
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
