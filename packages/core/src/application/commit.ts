// A Volunteer who has been selected says they will go ahead (docs/03 §3). That is
// when the fee is quoted, from the setting that is current then: the quote and the
// commitment are made together or not at all.
import type { Actor } from "../identity";
import type { PlacementRepository } from "../placement";
import { isPayable, type FeeOffer, type FeeQuote, type FeeQuotes } from "../fee";
import {
  changeApplication,
  type ApplicationRefusal,
  type ChangeDependencies,
  type Shown,
} from "./change";
import type { Application } from "./model";
import type { LinksTo, TellOfApplication } from "./tell";
import { asVolunteer } from "./within";

type Dependencies = ChangeDependencies &
  Readonly<{
    fees: FeeQuotes;
    placements: Pick<PlacementRepository, "findLive">;
    // Told, inside the same transaction, that the application is committed.
    tell: TellOfApplication;
  }>;

export type CommitResult =
  | Readonly<{ outcome: "committed"; application: Application; quote: FeeQuote }>
  // The placement is no longer published: there is nothing to go ahead with.
  | Readonly<{ outcome: "unavailable" }>
  // No fee has taken effect yet, so there is nothing to commit to.
  | Readonly<{ outcome: "no_fee" }>
  // The fee is not the one the Volunteer was shown, which is given: they look again.
  | Readonly<{ outcome: "fee_changed"; offer: FeeOffer }>
  | ApplicationRefusal;

export function commitToPlacements(dependencies: Dependencies) {
  const { fees, placements, tell, now = () => new Date() } = dependencies;
  return {
    commit: (
      actor: Actor | undefined,
      shown: Shown,
      shownFeeSettingId: string,
      links: LinksTo<"application.committed">,
    ) =>
      changeApplication<CommitResult>(dependencies, {
        role: "volunteer",
        within: (_, who) => asVolunteer(who),
        actor,
        shown,
        action: "commit",
        async make({ context, application, write }) {
          const live = await placements.findLive(context, application.placementId);
          if (!live) return { outcome: "unavailable" };
          const at = now();
          const issued = await fees.issue(context, {
            applicationId: application.id,
            shownFeeSettingId,
            at,
          });
          if (issued.outcome === "none_set") return { outcome: "no_fee" };
          if (issued.outcome === "changed") return { outcome: "fee_changed", offer: issued.offer };
          const committed = await write({ volunteerDecidedAt: at });
          // The Volunteer is asked to pay only what is due now; a fee due later
          // has a notice of its own (M4), queued here.
          const { volunteer, ...others } = links;
          await tell(context, {
            event: "application.committed",
            application: committed,
            links: isPayable(issued.quote, at) ? { ...others, volunteer } : others,
          });
          return { outcome: "committed", application: committed, quote: issued.quote };
        },
      }),
  };
}
