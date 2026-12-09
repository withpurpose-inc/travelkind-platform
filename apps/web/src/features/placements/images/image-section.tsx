// The images of a placement, drawn beside the questions of its section: the logo
// of the organisation and two photos.
import type { PlacementImages } from "@travelkind/core";
import { PHOTO_SLOTS } from "@travelkind/core";
import { placementsCopy } from "../copy";
import type { ImageSlot as Place, PlacementImageActions, SlotActions } from "../image-state";
import { ImageSlot } from "./image-slot";

const { images } = placementsCopy;

type Props = Readonly<{
  placementId: string;
  listed: PlacementImages;
  actions: PlacementImageActions;
}>;

// The page's actions, for this placement and this place.
const forPlace = (actions: PlacementImageActions, id: string, place: Place): SlotActions => ({
  upload: actions.upload.bind(null, id, place),
  describe: actions.describe.bind(null, id, place),
  remove: actions.remove.bind(null, id, place),
  start: actions.start.bind(null, id, place),
  finish: actions.finish.bind(null, id, place),
});

export function ImageSection({ placementId, listed, actions }: Props) {
  const changeable = listed.editable && listed.uploadsAvailable;
  const places: ReadonlyArray<Readonly<{ place: Place; image?: PlacementImages["logo"] }>> = [
    { place: "logo", image: listed.logo },
    ...PHOTO_SLOTS.map((slot) => ({
      place: slot,
      image: listed.photos.find((photo) => photo.kind === "photo" && photo.slot === slot),
    })),
  ];
  return (
    <div className="mt-6" role="group" aria-labelledby="images-heading">
      <h3 id="images-heading" className="mb-1 text-small font-semibold">
        {images.heading}
      </h3>
      <p className="mb-4 text-note">{images.intro}</p>
      {!listed.uploadsAvailable && <p className="mb-4 text-note">{images.unavailable}</p>}
      {listed.uploadsAvailable && !listed.editable && (
        <p className="mb-4 text-note">{images.locked}</p>
      )}
      {places.map(({ place, image }) => (
        <ImageSlot
          key={place}
          place={place}
          image={image}
          changeable={changeable}
          actions={forPlace(actions, placementId, place)}
        />
      ))}
    </div>
  );
}
