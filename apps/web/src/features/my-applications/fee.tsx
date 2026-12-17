// The fee: what would be quoted to one selected, or what was quoted when they
// committed.
import { formatAmount, type FeeOffer, type MyApplication } from "@travelkind/core";
import { formatDay } from "@/ui/day";
import { PADDED_PANEL } from "@/ui/surface";
import { myApplicationsCopy } from "./copy";

const { fee: words } = myApplicationsCopy;

const timingOf = ({ daysAfterCommitment }: FeeOffer) =>
  daysAfterCommitment === 0 ? words.straightAway : words.after(daysAfterCommitment);

// The amount to show and when it falls due: the quote once there is one.
function askedOf({ offer, fee }: MyApplication) {
  if (fee) {
    const due = fee.payable ? words.dueNow : words.dueOn(formatDay(fee.quote.dueAt));
    return { ...fee.quote, when: due };
  }
  return offer && { ...offer, when: timingOf(offer) };
}

export function Fee({ read }: Readonly<{ read: MyApplication }>) {
  const { offer, fee, application } = read;
  // Selected, with nothing to quote and a placement still published.
  const none = application.status === "selected" && !offer && read.placement.slug !== undefined;
  if (none) return <p className={`mb-4 ${PADDED_PANEL}`}>{words.none}</p>;
  const asked = askedOf(read);
  if (!asked) return null;
  return (
    <section aria-labelledby="fee" className={`mb-4 ${PADDED_PANEL}`}>
      <h2 id="fee" className="mb-2 text-small font-semibold">
        {words.title}
      </h2>
      <p className="text-title font-medium leading-heading">
        {formatAmount(asked.amountMinor, asked.currency)}
      </p>
      <p className="mt-1 mb-3 text-note font-semibold">{asked.when}</p>
      {fee && <p className="mb-2 text-note">{words.notYet}</p>}
      <p className="text-note">{words.costs}</p>
    </section>
  );
}
