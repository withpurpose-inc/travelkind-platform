// What a Host sees of the images of a placement: where they are developed, and
// once they can no longer be changed.
import type { Actor } from "../identity";
import { SHOWN_LINK_SECONDS, variantKey, type Media } from "../media";
import { isRecordId } from "../ports";
import type { Dependencies, ImageRefusal, PlacementImages, ShownImage } from "./image-types";
import { mayDevelopPlacements } from "./policy";
import { statusAfter } from "./state";
import { asHost } from "./within";

export function listImages({ transaction, placements, organisations, media, work }: Dependencies) {
  return async function list(
    actor: Actor | undefined,
    placementId: string,
  ): Promise<PlacementImages | ImageRefusal> {
    if (!actor) return { outcome: "denied" };
    const found = await transaction.run(async (context) => {
      const own = await asHost(organisations, context, actor, mayDevelopPlacements);
      if (!own) return { outcome: "denied" } as const;
      if (!isRecordId(placementId)) return { outcome: "none" } as const;
      const placement = await placements.find(context, own.scope, placementId);
      if (!placement) return { outcome: "none" } as const;
      return {
        outcome: "listed",
        logo: await media.logoOf(context, own.organisation.id),
        photos: await media.photosOf(context, placement.id),
        editable: statusAfter(placement.status, "save") !== undefined,
      } as const;
    });
    if (found.outcome !== "listed") return found;
    const { logo, photos, editable } = found;
    // A link for the owner to see the thumbnail by, where there is storage.
    const shown = async (image: Media): Promise<ShownImage> =>
      work
        ? {
            ...image,
            thumbUrl: await work.storage.signedReadUrl(
              variantKey(image.id, "thumb", image.contentType),
              SHOWN_LINK_SECONDS,
            ),
          }
        : image;
    return {
      outcome: "listed",
      logo: logo && (await shown(logo)),
      photos: await Promise.all(photos.map(shown)),
      editable,
      uploadsAvailable: work !== undefined,
    };
  };
}
