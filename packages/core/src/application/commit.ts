// A Volunteer who has been selected says they will go ahead (docs/03 §3). That is
// when the fee is quoted, from the setting that is current then: the quote and the
// commitment are made together or not at all.
import type { Actor } from "../identity";
import type { FeeOffer, FeeQuote, FeeQuotes } from "../fee";
import type { TransactionContext } from "../ports";
import {
  changeApplication,
  type ApplicationRefusal,
  type ChangeDependencies,
  type Shown,
} from "./change";
import type { Application } from "./model";
import { asVolunteer } from "./within";

type Dependencies = ChangeDependencies &
  Readonly<{
    fees: FeeQuotes;
    // Told, inside the same transaction, that the application is committed and
    // what the Volunteer was quoted. Payment adds to what it does.
    tellCommitted: (
      context: TransactionContext,
      committed: Readonly<{ application: Application; quote: FeeQuote }>,
    ) => Promise<void>;
  }>;

export type CommitResult =
  | Readonly<{ outcome: "committed"; application: Application; quote: FeeQuote }>
  // No fee has taken effect yet, so there is nothing to commit to.
  | Readonly<{ outcome: "no_fee" }>
  // The fee is not the one the Volunteer was shown, which is given: they look again.
  | Readonly<{ outcome: "fee_changed"; offer: FeeOffer }>
  | ApplicationRefusal;

export function commitToPlacements(dependencies: Dependencies) {
  const { fees, tellCommitted, now = () => new Date() } = dependencies;
  return {
    commit: (actor: Actor | undefined, shown: Shown, shownFeeSettingId: string) =>
      changeApplication<CommitResult>(dependencies, {
        role: "volunteer",
        within: (_, who) => asVolunteer(who),
        actor,
        shown,
        action: "commit",
        async make({ context, application, write }) {
          const at = now();
          const issued = await fees.issue(context, {
            applicationId: application.id,
            shownFeeSettingId,
            at,
          });
          if (issued.outcome === "none_set") return { outcome: "no_fee" };
          if (issued.outcome === "changed") return { outcome: "fee_changed", offer: issued.offer };
          const committed = await write({ volunteerDecidedAt: at });
          await tellCommitted(context, { application: committed, quote: issued.quote });
          return { outcome: "committed", application: committed, quote: issued.quote };
        },
      }),
  };
}
