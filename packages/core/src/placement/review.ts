// What an Admin does with a placement: notes, asks for changes, approves and
// publishes, or archives (docs/03 §2).
import { FIELD_TYPE_RULES, type Finding, type Form } from "../content";
import type { Actor } from "../identity";
import type { ObjectStorage, TransactionContext } from "../ports";
import {
  changePlacement,
  type ChangeDependencies,
  type PlacementRefusal,
  type Shown,
} from "./change";
import { placementForm } from "./form";
import type { Placement, PlacementChange, PlacementSubmission, Review, Verdict } from "./model";
import { approval, ImagesMissingError, publication, sharePublicly } from "./publication";
import type { PlacementAction } from "./state";
import type { Decided } from "./tell-decided";
import { asAdmin } from "./within";

// What was typed: either box may be left empty.
export type TypedReview = Readonly<{ message: string; note: string }>;

type Reviewed = Readonly<{ outcome: "reviewed"; placement: Placement }>;

type Made = Reviewed | Readonly<{ outcome: "refused"; findings: ReadonlyArray<Finding> }>;

// The images to publish are not all there: nothing was decided, and the Host has
// to send them again.
type ImagesMissing = Readonly<{ outcome: "images_missing" }>;

export type ReviewResult = Made | PlacementRefusal | ImagesMissing;

const rules = FIELD_TYPE_RULES.long_text;

// A box as it was typed: nothing when it was left blank.
function textOf(entry: string): string | undefined {
  const read = rules.read(entry);
  return typeof read === "string" ? read : undefined;
}

// Read and judged as any long answer is.
function readReview(typed: TypedReview, needsMessage: boolean) {
  const messageToHost = textOf(typed.message);
  const internalNote = textOf(typed.note);
  const findings: Finding[] = [];
  for (const [key, text] of [
    ["message", messageToHost],
    ["note", internalNote],
  ] as const) {
    const problem = text === undefined ? undefined : rules.problem(text);
    if (problem) findings.push({ key, problem });
  }
  if (needsMessage && messageToHost === undefined) {
    findings.push({ key: "message", problem: "required" });
  }
  const review: Review = { messageToHost, internalNote };
  return { findings, review };
}

type Dependencies = ChangeDependencies &
  Readonly<{
    // Told that changes were asked for, or that it was published, as part of deciding.
    onChangesRequested?: Tell;
    onPublished?: Tell;
    // Where the images of what is published are made public.
    storage?: ObjectStorage;
    // Left out, the app's own.
    form?: Form;
    // Told, as part of deciding, that a placement the public could read now
    // shows something else, or nothing.
    onImagesRetired?: (context: TransactionContext, placementId: string) => Promise<void>;
  }>;

type Tell = (context: TransactionContext, decided: Decided) => Promise<void>;

// Where a message leads, from the placement as it is after the decision.
export type LinkTo = (placement: Placement) => string;

type Decision = Readonly<{
  action: PlacementAction;
  needsMessage?: boolean;
  verdict?: (decidedBy: string) => Verdict;
  // Done with what was reviewed before it is written, so that a failure here
  // leaves the decision unmade.
  before?: (
    reviewed: PlacementSubmission,
    context: TransactionContext,
    found: Placement,
  ) => Promise<void>;
  then?: (placement: Placement, reviewed: PlacementSubmission) => PlacementChange;
}>;

export function reviewPlacements(dependencies: Dependencies) {
  const { placements, onChangesRequested, onPublished, onImagesRetired, storage } = dependencies;
  const { form = placementForm() } = dependencies;
  // Only what has been public can have left something there.
  const retire = async (context: TransactionContext, { id, publishedSubmissionId }: Placement) => {
    if (publishedSubmissionId) await onImagesRetired?.(context, id);
  };
  const tells: Partial<Record<PlacementAction, Tell>> = {
    request_changes: onChangesRequested,
    publish: onPublished,
  };
  const admin = {
    role: "admin" as const,
    within: (_: TransactionContext, actor: Actor) => asAdmin(actor),
  };

  const decide =
    ({ action, needsMessage = false, verdict, before, then }: Decision) =>
    (
      actor: Actor | undefined,
      shown: Shown,
      typed: TypedReview,
      // Where the message to the Host leads: left out, none is sent.
      linkTo?: LinkTo,
    ): Promise<ReviewResult> =>
      // The decision is undone with the transaction that was to write it.
      changePlacement<Made | ImagesMissing>(dependencies, {
        ...admin,
        actor,
        shown,
        action,
        async make({ context, placement: found, actor: by, write }) {
          const { findings, review } = readReview(typed, needsMessage);
          if (findings.length > 0) return { outcome: "refused", findings };
          const reviewed = await placements.reviewLatest(context, found, {
            ...review,
            ...verdict?.(by.userId),
          });
          await before?.(reviewed, context, found);
          const placement = await write(then?.(found, reviewed));
          if (action === "publish") await retire(context, found);
          const tell = tells[action];
          if (tell && linkTo) {
            await tell(context, {
              submissionId: reviewed.id,
              userId: reviewed.submittedBy,
              link: linkTo(placement),
            });
          }
          return { outcome: "reviewed", placement };
        },
      }).catch((error: unknown) => {
        if (error instanceof ImagesMissingError) return { outcome: "images_missing" } as const;
        throw error;
      });

  return {
    saveNote: decide({ action: "save_review_note" }),
    requestChanges: decide({
      action: "request_changes",
      needsMessage: true,
      verdict: (decidedBy) => ({ decision: "changes_requested", decidedBy }),
    }),
    approveAndPublish: decide({
      action: "publish",
      verdict: approval,
      before: async ({ images }, context, { organisationId }) => {
        await placements.lockPublicImages(context, organisationId);
        await sharePublicly(storage, images);
      },
      then: (found, reviewed) => publication(found, reviewed, form),
    }),
    // Takes a published placement out of sight, keeping its record.
    archive: (actor: Actor | undefined, shown: Shown) =>
      changePlacement<Reviewed>(dependencies, {
        ...admin,
        actor,
        shown,
        action: "archive",
        async make({ context, placement: found, write }) {
          const placement = await write();
          await retire(context, found);
          return { outcome: "reviewed", placement };
        },
      }),
  };
}
