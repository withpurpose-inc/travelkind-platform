// The images a submission was sent with, and how they are shown. A submission
// keeps what its images said and where their files are, so that what is
// reviewed and published stays as it was whatever the Host changes afterwards.
import type { Logo, Media, Photo } from "./model";
import type { MediaKind, MediaType, PhotoSlot } from "./rules";
import type { ObjectStorage } from "../ports";
import { MEDIA_SIZES, MEDIA_WIDTHS, SHOWN_LINK_SECONDS, variantKey } from "./variants";

export type ImageSnapshot = Readonly<{
  id: string;
  kind: MediaKind;
  // Where a photo is; a logo has none.
  slot?: PhotoSlot;
  contentType: MediaType;
  width: number;
  height: number;
  altText: string;
}>;

// The logo first, then the photos in their places.
export function snapshotOf(
  logo: Logo | undefined,
  photos: ReadonlyArray<Photo>,
): ReadonlyArray<ImageSnapshot> {
  const placed = [...photos].sort((a, b) => a.slot - b.slot);
  return [...(logo ? [logo] : []), ...placed].map(
    ({ id, kind, contentType, width, height, altText, ...rest }: Media) => ({
      id,
      kind,
      ...("slot" in rest ? { slot: rest.slot } : {}),
      contentType,
      width,
      height,
      altText,
    }),
  );
}

// The files a visitor is sent: every size but the one kept as given.
export const sharedKeys = ({ id, contentType }: ImageSnapshot): ReadonlyArray<string> =>
  MEDIA_SIZES.map((size) => variantKey(id, size, contentType));

// One size of a picture, and how wide it really is: never wider than the image.
export type PictureSource = Readonly<{ url: string; width: number }>;

export type Picture = Readonly<{
  altText: string;
  // Of the image, so that a page keeps room for it before it loads.
  width: number;
  height: number;
  // The narrowest first, one to each width the sizes really come to.
  sources: ReadonlyArray<PictureSource>;
}>;

export type Pictures = Readonly<{ logo?: Picture; photos: ReadonlyArray<Picture> }>;

export const NO_PICTURES: Pictures = { photos: [] };

async function pictureOf(image: ImageSnapshot, addressOf: AddressOf): Promise<Picture> {
  const sources: PictureSource[] = [];
  for (const size of MEDIA_SIZES) {
    const width = Math.min(MEDIA_WIDTHS[size], image.width);
    // A small image has the same width for two sizes: it is offered once.
    if (sources.some((source) => source.width === width)) continue;
    sources.push({ url: await addressOf(variantKey(image.id, size, image.contentType)), width });
  }
  sources.sort((a, b) => a.width - b.width);
  return { altText: image.altText, width: image.width, height: image.height, sources };
}

// The address to show a file by is the caller's to make: a link that expires for
// a file kept private, or the file's own address once it is public.
export async function showPictures(
  images: ReadonlyArray<ImageSnapshot>,
  addressOf: AddressOf,
): Promise<Pictures> {
  const pictures = await Promise.all(
    images.map(async (image) => [image.kind, await pictureOf(image, addressOf)] as const),
  );
  const logo = pictures.find(([kind]) => kind === "logo")?.[1];
  return {
    ...(logo ? { logo } : {}),
    photos: pictures.filter(([kind]) => kind === "photo").map(([, picture]) => picture),
  };
}

// How a file is reached: by a link that expires, while it is private, or by the
// address of its public copy.
export type AddressOf = (key: string) => Promise<string> | string;

export const signedAddress =
  (storage: ObjectStorage): AddressOf =>
  (key) =>
    storage.signedReadUrl(key, SHOWN_LINK_SECONDS);

export const publicAddress =
  (storage: ObjectStorage): AddressOf =>
  (key) =>
    storage.publicUrl(key);
