// One place an image goes: what is there, and the forms to change it.
import type { ShownImage } from "@travelkind/core";
import { SURFACE } from "@/ui/surface";
import { placementsCopy } from "../copy";
import type { ImageSlot as Place, SlotActions } from "../image-state";
import { ImageRemoveForm } from "./image-remove-form";
import { ImageTextForm } from "./image-text-form";
import { ImageUploadForm } from "./image-upload-form";

const { images } = placementsCopy;

type Props = Readonly<{
  place: Place;
  image?: ShownImage;
  // Whether it can be changed: not once the placement is with TravelKind.
  changeable: boolean;
  actions: SlotActions;
}>;

export function ImageSlot({ place, image, changeable, actions }: Props) {
  const heading = `image-${place}`;
  return (
    <section aria-labelledby={heading} className={`${SURFACE} mb-4 p-5`}>
      <h3 id={heading} className="mb-3 text-small font-semibold">
        {images.slots[place]}
      </h3>
      {image ? (
        <div className="flex flex-wrap items-start gap-5">
          {image.thumbUrl && (
            // Kept on a storage of its own, by a link that expires: it is not one an
            // image service could be given.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image.thumbUrl}
              alt={image.altText}
              width={image.width}
              height={image.height}
              style={{ aspectRatio: `${image.width} / ${image.height}` }}
              className="max-h-40 w-auto max-w-40 rounded-control border border-line object-contain"
            />
          )}
          <div className="min-w-0 flex-1 basis-64">
            {changeable ? (
              <>
                <ImageTextForm action={actions.describe} altText={image.altText} />
                <ImageRemoveForm action={actions.remove} />
              </>
            ) : (
              <p className="text-note">{image.altText}</p>
            )}
          </div>
        </div>
      ) : (
        <p className="text-note">{images.empty}</p>
      )}
      {changeable && <ImageUploadForm actions={actions} replacing={image !== undefined} />}
    </section>
  );
}
