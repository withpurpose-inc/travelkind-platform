// What a Host does with a placement: starts it, saves it and submits it
// (docs/03 §2).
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
import type { MediaRepository } from "../media";
import type { TransactionContext } from "../ports";
import {
  changePlacement,
  type ChangeDependencies,
  type PlacementRefusal,
  type Shown,
} from "./change";
import { placementForm } from "./form";
import { recordPlacement } from "./history";
import { imagesOf } from "./images-of";
import type { Placement } from "./model";
import { mayDevelopPlacements } from "./policy";
import type { SubmittedLinks, Submitting } from "./tell-submitted";
import { asHost, type Organisations } from "./within";

type Dependencies = ChangeDependencies &
  Readonly<{
    organisations: Organisations;
    // Where the images sent with a submission are read from.
    media: MediaRepository;
    // Left out, the app's own.
    form?: Form;
    // Told of a submission, as part of saving it.
    onSubmitted?: (context: TransactionContext, submitting: Submitting) => Promise<void>;
  }>;

type Changed = Readonly<{ outcome: "saved"; placement: Placement }>;

export type CreatePlacementResult = Changed | Readonly<{ outcome: "denied" }>;

type Saved = Changed | Exclude<SaveResult, { outcome: "saved" }>;

export type SavePlacementResult = Saved | PlacementRefusal;

type Submitted =
  | Readonly<{ outcome: "submitted"; placement: Placement }>
  | Readonly<{ outcome: "incomplete"; findings: ReadonlyArray<Finding> }>;

export type SubmitPlacementResult = Submitted | PlacementRefusal;

export function developPlacements(dependencies: Dependencies) {
  const { transaction, placements, organisations, media, audit, onSubmitted } = dependencies;
  const { form = placementForm() } = dependencies;
  const host = {
    role: "host_member" as const,
    within: (context: TransactionContext, actor: Actor) =>
      asHost(organisations, context, actor, mayDevelopPlacements),
  };

  return {
    async create(actor: Actor | undefined): Promise<CreatePlacementResult> {
      if (!actor) return { outcome: "denied" };
      return transaction.run<CreatePlacementResult>(async (context) => {
        const own = await asHost(organisations, context, actor, mayDevelopPlacements);
        if (!own) return { outcome: "denied" };
        const placement = await placements.create(context, {
          organisationId: own.organisation.id,
          formVersion: form.version,
        });
        const by = { actorRole: "host_member", actorUserId: actor.userId } as const;
        await recordPlacement(audit, context, { by, placement });
        return { outcome: "saved", placement };
      });
    },

    save: (actor: Actor | undefined, shown: Shown, sent: Submission) =>
      changePlacement<Saved>(dependencies, {
        ...host,
        actor,
        shown,
        action: "save",
        async make({ placement: found, write }) {
          const result = saveSections(form, found, sent);
          if (result.outcome !== "saved") return result;
          const placement = await write({ answers: result.answers, formVersion: form.version });
          return { outcome: "saved", placement };
        },
      }),

    // Takes a published placement up again: it is a draft to change, while the
    // published one stays as the public reads it, until a new one is approved.
    startRevision: (actor: Actor | undefined, shown: Shown) =>
      changePlacement<Changed>(dependencies, {
        ...host,
        actor,
        shown,
        action: "start_revision",
        make: async ({ write }) => ({ outcome: "saved", placement: await write() }),
      }),

    // `links` are the addresses in the messages that tell of it.
    submit: (actor: Actor | undefined, shown: Shown, links?: SubmittedLinks) =>
      changePlacement<Submitted>(dependencies, {
        ...host,
        actor,
        shown,
        action: "submit",
        async make({ context, placement: found, actor: by, write }) {
          const findings = findingsFor(form, found.answers, "placement_submission");
          if (findings.length > 0) return { outcome: "incomplete", findings };
          // Only what the form asks now: what is reviewed is what is published.
          const asked = new Set(fieldsOf(form).map(({ key }) => key));
          const submission = await placements.addSubmission(context, {
            placementId: found.id,
            submittedBy: by.userId,
            answers: Object.fromEntries(
              Object.entries(found.answers).filter(([key]) => asked.has(key)),
            ),
            formVersion: form.version,
            images: await imagesOf(media, context, found),
          });
          const placement = await write({ currentSubmissionId: submission.id });
          if (onSubmitted && links) {
            await onSubmitted(context, { submissionId: submission.id, userId: by.userId, links });
          }
          return { outcome: "submitted", placement };
        },
      }),
  };
}
