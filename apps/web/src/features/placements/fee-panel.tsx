// What a volunteer is told about applying and fees, with the ways to apply and to
// save.
import type { ReactNode } from "react";
import { ACTION_STYLE, SECONDARY_STYLE } from "@/ui/action-style";
import { PADDED_PANEL } from "@/ui/surface";
import { placementsCopy } from "./copy";

const { preview } = placementsCopy;
const OFF = "w-full cursor-not-allowed justify-center opacity-60";

type Props = Readonly<{
  note: string;
  // The ways to apply and to save: null where there is none for the one asking.
  // Left out, as in a preview, each is shown and not usable.
  apply?: ReactNode;
  save?: ReactNode;
}>;

export function FeePanel({ note, apply, save }: Props) {
  return (
    <section aria-labelledby="fee-heading" className={PADDED_PANEL}>
      <h2 id="fee-heading" className="mb-3 text-small font-semibold">
        {preview.fee}
      </h2>
      <p className="mb-4 text-note whitespace-pre-line">{note}</p>
      <div className="grid gap-3">
        {apply !== undefined ? (
          apply
        ) : (
          <button type="button" disabled className={`${ACTION_STYLE} ${OFF} hover:bg-action`}>
            {preview.apply}
          </button>
        )}
        {save !== undefined ? (
          save
        ) : (
          <button type="button" disabled className={`${SECONDARY_STYLE} ${OFF} hover:bg-raised`}>
            {preview.save}
          </button>
        )}
      </div>
    </section>
  );
}
