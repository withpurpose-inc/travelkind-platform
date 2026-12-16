// What a Volunteer does with an application before it is decided: starts it,
// saves it, sends it, or throws it away (docs/03 §3).
import {
  fieldsOf,
  findingsFor,
  saveSections,
  type Finding,
  type Form,
  type SaveResult,
  type Submission,
} from "../content";
import type { Actor } from "../identity";
import type { TransactionContext } from "../ports";
import type { PlacementRepository } from "../placement";
import {
  changeApplication,
  type ApplicationRefusal,
  type ChangeDependencies,
  type Shown,
} from "./change";
import { applicationForm } from "./form";
import { recordApplication, recordDiscarded } from "./history";
import type { Application } from "./model";
import { ACTIVE_STATUSES } from "./state";
import { asVolunteer, type Organisations } from "./within";

type Dependencies = ChangeDependencies &
  Readonly<{
    organisations: Organisations;
    placements: Pick<PlacementRepository, "findPublished" | "findLive">;
    // Left out, the app's own.
    form?: Form;
    // PROVISIONAL (O10): the most applications one Volunteer may have sent and
    // open at once. Left out, there is no limit.
    maxActive?: number;
  }>;

export type StartResult =
  | Readonly<{ outcome: "started"; application: Application }>
  // The Volunteer applied to this placement already, whatever came of it.
  | Readonly<{ outcome: "exists"; application: Application }>
  // No placement of that address is published.
  | Readonly<{ outcome: "unavailable" }>
  // The placement is their own organisation's.
  | Readonly<{ outcome: "own_placement" }>
  | Readonly<{ outcome: "denied" }>
  // Another start made the application first: look again.
  | Readonly<{ outcome: "stale" }>;

type Saved =
  | Readonly<{ outcome: "saved"; application: Application }>
  | Exclude<SaveResult, { outcome: "saved" }>;

export type SaveApplicationResult = Saved | ApplicationRefusal;

type Submitted =
  | Readonly<{ outcome: "submitted"; application: Application }>
  | Readonly<{ outcome: "incomplete"; findings: ReadonlyArray<Finding> }>
  // The placement is no longer published, or has become their own organisation's.
  | Readonly<{ outcome: "unavailable" }>
  | Readonly<{ outcome: "own_placement" }>
  // They have as many sent and open as the limit allows.
  | Readonly<{ outcome: "limit" }>;

export type SubmitApplicationResult = Submitted | ApplicationRefusal;

export type DiscardApplicationResult = Readonly<{ outcome: "discarded" }> | ApplicationRefusal;

export function applyToPlacements(dependencies: Dependencies) {
  const { transaction, applications, organisations, placements, audit, maxActive } = dependencies;
  const { form = applicationForm(), now = () => new Date() } = dependencies;
  const volunteer = {
    role: "volunteer" as const,
    within: (_: TransactionContext, actor: Actor) => asVolunteer(actor),
  };
  const by = (actor: Actor) => ({ actorRole: "volunteer", actorUserId: actor.userId }) as const;
  // A Host member who is also a Volunteer does not apply to their own placements.
  const isOwn = async (context: TransactionContext, actor: Actor, organisationId: string) =>
    (await organisations.ofMember(context, actor.userId))?.id === organisationId;

  return {
    async start(actor: Actor | undefined, slug: string): Promise<StartResult> {
      if (!actor) return { outcome: "denied" };
      return transaction.run<StartResult>(async (context) => {
        const within = asVolunteer(actor);
        if (!within) return { outcome: "denied" };
        const found = await placements.findPublished(context, slug);
        if (!found) return { outcome: "unavailable" };
        const { placement, submission } = found;
        if (await isOwn(context, actor, placement.organisationId)) {
          return { outcome: "own_placement" };
        }
        const [existing] = await applications.list(context, within.scope, {
          placementId: placement.id,
          limit: 1,
          offset: 0,
        });
        if (existing) return { outcome: "exists", application: existing };
        const application = await applications.create(context, {
          placementId: placement.id,
          volunteerId: actor.userId,
          placementSubmissionId: submission.id,
          formVersion: form.version,
        });
        if (!application) return { outcome: "stale" };
        await recordApplication(audit, context, { by: by(actor), application });
        return { outcome: "started", application };
      });
    },

    save: (actor: Actor | undefined, shown: Shown, sent: Submission) =>
      changeApplication<Saved>(dependencies, {
        ...volunteer,
        actor,
        shown,
        action: "save",
        async make({ application, write }) {
          const result = saveSections(form, application, sent);
          if (result.outcome !== "saved") return result;
          const saved = await write({ answers: result.answers, formVersion: form.version });
          return { outcome: "saved", application: saved };
        },
      }),

    submit: (actor: Actor | undefined, shown: Shown) =>
      changeApplication<Submitted>(dependencies, {
        ...volunteer,
        actor,
        shown,
        action: "submit",
        async make({ context, application, actor: who, write }) {
          const findings = findingsFor(form, application.answers, "application_submission");
          if (findings.length > 0) return { outcome: "incomplete", findings };
          const live = await placements.findLive(context, application.placementId);
          if (!live) return { outcome: "unavailable" };
          if (await isOwn(context, who, live.placement.organisationId)) {
            return { outcome: "own_placement" };
          }
          if (maxActive !== undefined) {
            const counts = await applications.countByStatus(context, {
              kind: "volunteer",
              userId: who.userId,
            });
            const open = ACTIVE_STATUSES.reduce((sum, status) => sum + (counts[status] ?? 0), 0);
            if (open >= maxActive) return { outcome: "limit" };
          }
          // Only what the form asks now: what is decided on is what is kept.
          const asked = new Set(fieldsOf(form).map(({ key }) => key));
          const sent = await write({
            answers: Object.fromEntries(
              Object.entries(application.answers).filter(([key]) => asked.has(key)),
            ),
            formVersion: form.version,
            placementSubmissionId: live.submission.id,
            submittedAt: now(),
          });
          return { outcome: "submitted", application: sent };
        },
      }),

    discard: (actor: Actor | undefined, shown: Shown) =>
      changeApplication<DiscardApplicationResult>(dependencies, {
        ...volunteer,
        actor,
        shown,
        action: "discard",
        async make({ context, application, actor: who }) {
          await applications.discard(context, application);
          await recordDiscarded(audit, context, by(who), application);
          return { outcome: "discarded" };
        },
      }),
  };
}
