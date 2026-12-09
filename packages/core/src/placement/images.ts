// What a Host does with the images of a placement: its logo and two photos
// (docs/03 §2). What an image must be is for core/src/media to say; this says
// who may add one where, and what that leaves recorded.
import type { AuditLog } from "../audit";
import type { Actor, Role } from "../identity";
import {
  altTextProblem,
  discardFiles,
  finishUpload,
  isPhotoSlot,
  receiveUpload,
  startUpload,
  type Media,
  type MediaDraft,
  type MediaRepository,
  type Finished,
  type MediaWork,
  type PhotoSlot,
  type Started,
} from "../media";
import type { Organisation } from "../organisation";
import { isRecordId, type Transaction, type TransactionContext } from "../ports";
import type { Placement } from "./model";
import { mayDevelopPlacements } from "./policy";
import type { PlacementRepository } from "./repository";
import { statusAfter } from "./state";
import type { ImageInvalid, ImageRefusal, ImageTarget, Said, Taken } from "./image-types";
import { asHost, type Organisations } from "./within";

type Dependencies = Readonly<{
  transaction: Transaction;
  placements: PlacementRepository;
  organisations: Organisations;
  media: MediaRepository;
  audit: AuditLog<Role>;
  // Left out where no storage is set up: nothing is then taken in.
  work?: MediaWork;
}>;

// Whom the images are for, and for a photo the placement and the place.
type Reached = Readonly<{ organisation: Organisation; placement?: Placement; slot?: PhotoSlot }>;

const BY = (actor: Actor) => ({ actorRole: "host_member", actorUserId: actor.userId }) as const;

export function placementImages(dependencies: Dependencies) {
  const { transaction, placements, organisations, media, audit, work } = dependencies;

  // The organisation and placement the person may change the images of.
  async function reach(
    context: TransactionContext,
    actor: Actor,
    target: ImageTarget,
  ): Promise<Reached | ImageRefusal> {
    const own = await asHost(organisations, context, actor, mayDevelopPlacements);
    if (!own) return { outcome: "denied" };
    if (target.kind === "logo") return { organisation: own.organisation };
    if (!isPhotoSlot(target.slot) || !isRecordId(target.placementId)) return { outcome: "none" };
    const placement = await placements.find(context, own.scope, target.placementId);
    if (!placement) return { outcome: "none" };
    // Images change as the answers do: while the Host holds the placement.
    if (!statusAfter(placement.status, "save")) return { outcome: "locked" };
    return { organisation: own.organisation, placement, slot: target.slot };
  }

  // A refusal says its outcome; what is made, or found, does not.
  const refusedAs = (value: object): value is ImageRefusal => "outcome" in value;

  // Runs what a person does with the place they reach, in one transaction.
  const reaching = <Result extends object>(
    actor: Actor | undefined,
    target: ImageTarget,
    use: (context: TransactionContext, reached: Reached, person: Actor) => Promise<Result>,
  ): Promise<Result | ImageRefusal> =>
    actor
      ? transaction.run(async (context) => {
          const reached = await reach(context, actor, target);
          return refusedAs(reached) ? reached : use(context, reached, actor);
        })
      : Promise.resolve({ outcome: "denied" });

  // What the target holds now.
  async function held(
    context: TransactionContext,
    { organisation, placement, slot }: Reached,
  ): Promise<Media | undefined> {
    if (!placement) return media.logoOf(context, organisation.id);
    return (await media.photosOf(context, placement.id)).find((photo) => photo.slot === slot);
  }

  const record = (
    context: TransactionContext,
    actor: Actor,
    { organisation, placement }: Reached,
    action: "placement.image_added" | "placement.image_removed",
    image: Media,
  ) =>
    audit.record(context, {
      ...BY(actor),
      action,
      entityType: placement ? "placement" : "organisation",
      entityId: placement?.id ?? organisation.id,
      after: {
        mediaId: image.id,
        kind: image.kind,
        slot: image.kind === "photo" ? image.slot : null,
      },
    });

  // A removed photo's files go too, unless a submission of the placement may
  // show it to Admin: those are kept, and the record goes.
  const dropFiles = async (image: Media | undefined, { placement }: Reached) => {
    if (!image || !work || image.kind === "logo" || placement?.currentSubmissionId) return;
    await discardFiles(work, image.id, image.contentType);
  };

  // Whether this person may, and storage is set up: before any file is read,
  // which is slow and needs no transaction.
  async function ready(
    actor: Actor | undefined,
    target: ImageTarget,
  ): Promise<Readonly<{ actor: Actor; organisationId: string; work: MediaWork }> | ImageRefusal> {
    const reached = await reaching(actor, target, async (_, own, person) => ({ own, person }));
    if (refusedAs(reached)) return reached;
    if (!work) return { outcome: "unavailable" };
    return { actor: reached.person, organisationId: reached.own.organisation.id, work };
  }

  // The same, and what must come with the file is there.
  async function prepare(actor: Actor | undefined, target: ImageTarget, said: Said) {
    const found = await ready(actor, target);
    if (refusedAs(found)) return found;
    const altText = altTextProblem(said.altText);
    if (altText) return { outcome: "invalid", field: "altText", problem: altText } as const;
    if (!said.permission) {
      return { outcome: "invalid", field: "permission", problem: "unconfirmed" } as const;
    }
    return found;
  }

  // Saves the image that was made, in place of what was there. The placement is
  // looked at again, as it is now, not as it was: it may have gone to Admin.
  async function keep(
    actor: Actor,
    target: ImageTarget,
    made: MediaWork,
    said: Readonly<{ id: string }> & Said,
    done: Extract<Finished, { outcome: "finished" }>,
  ): Promise<Taken> {
    const { contentType, width, height } = done;
    const discardNew = () => discardFiles(made, said.id, contentType);
    try {
      const saved = await transaction.run(async (context) => {
        const reached = await reach(context, actor, target);
        if (refusedAs(reached)) return reached;
        const old = await held(context, reached);
        if (old) await media.remove(context, old.id);
        const common = {
          id: said.id,
          organisationId: reached.organisation.id,
          contentType,
          width,
          height,
          altText: said.altText.trim(),
          uploadedBy: actor.userId,
        };
        const draft: MediaDraft =
          reached.placement && reached.slot
            ? { ...common, kind: "photo", placementId: reached.placement.id, slot: reached.slot }
            : { ...common, kind: "logo" };
        const image = await media.add(context, draft);
        await record(context, actor, reached, "placement.image_added", image);
        return { image, old, reached };
      });
      if (refusedAs(saved)) {
        await discardNew();
        return saved;
      }
      await dropFiles(saved.old, saved.reached);
      return { outcome: "added", image: saved.image };
    } catch (error) {
      await discardNew();
      throw error;
    }
  }

  return {
    // A link to send the file to, once the type and size it says are checked.
    async start(
      actor: Actor | undefined,
      target: ImageTarget,
      asked: Readonly<{ contentType: string; size: number }>,
    ): Promise<Started | ImageRefusal> {
      const found = await ready(actor, target);
      if (refusedAs(found)) return found;
      return startUpload(found.work, { organisationId: found.organisationId, ...asked });
    },

    // Checks the file that was sent to the link, and keeps it in place of what
    // was there.
    async finish(
      actor: Actor | undefined,
      target: ImageTarget,
      uploaded: Readonly<{ id: string }> & Said,
    ): Promise<Taken> {
      const prepared = await prepare(actor, target, uploaded);
      if (!("work" in prepared)) return prepared;
      const done = await finishUpload(prepared.work, {
        organisationId: prepared.organisationId,
        id: uploaded.id,
      });
      return done.outcome === "finished"
        ? keep(prepared.actor, target, prepared.work, uploaded, done)
        : done;
    },

    // The same, for a file that came to the server in a form, where no script
    // sends it to the link.
    async upload(
      actor: Actor | undefined,
      target: ImageTarget,
      file: Readonly<{ contentType: string; bytes: Uint8Array }>,
      said: Said,
    ): Promise<Taken> {
      const prepared = await prepare(actor, target, said);
      if (!("work" in prepared)) return prepared;
      const received = await receiveUpload(prepared.work, {
        organisationId: prepared.organisationId,
        ...file,
      });
      return received.outcome === "finished"
        ? keep(prepared.actor, target, prepared.work, { ...said, id: received.id }, received)
        : received;
    },

    // Rewrites what an image is said to show.
    async describe(
      actor: Actor | undefined,
      target: ImageTarget,
      altText: string,
    ): Promise<Readonly<{ outcome: "described" }> | ImageInvalid | ImageRefusal> {
      return reaching(actor, target, async (context, reached) => {
        const image = await held(context, reached);
        if (!image) return { outcome: "none" } as const;
        const problem = altTextProblem(altText);
        if (problem) return { outcome: "invalid", field: "altText", problem } as const;
        await media.describe(context, image.id, altText.trim());
        return { outcome: "described" } as const;
      });
    },

    async remove(
      actor: Actor | undefined,
      target: ImageTarget,
    ): Promise<Readonly<{ outcome: "removed" }> | ImageRefusal> {
      const removed = await reaching(actor, target, async (context, reached, person) => {
        const image = await held(context, reached);
        if (!image) return { outcome: "none" } as const;
        await media.remove(context, image.id);
        await record(context, person, reached, "placement.image_removed", image);
        return { image, reached };
      });
      if (refusedAs(removed)) return removed;
      await dropFiles(removed.image, removed.reached);
      return { outcome: "removed" };
    },
  };
}
