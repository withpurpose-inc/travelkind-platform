// The sizes each image is kept in, and where. Every size is made when an upload
// is finished, so a page asks for the one that fits and a phone on a slow
// connection is not sent a photograph made for a wall.
import { MEDIA_TYPES, type MediaType } from "./rules";

// Widest first. Nothing is made larger than the image is.
export const MEDIA_WIDTHS = { large: 1600, medium: 800, thumb: 320 } as const;

export type MediaWidth = keyof typeof MEDIA_WIDTHS;

// "original" is the image at the size it was given, turned upright and with what
// it records of where and how it was taken left out.
// The sizes made from it, the widest first.
export const MEDIA_SIZES = Object.keys(MEDIA_WIDTHS) as ReadonlyArray<MediaWidth>;

export const MEDIA_VARIANTS: ReadonlyArray<"original" | MediaWidth> = ["original", ...MEDIA_SIZES];

export type MediaVariant = (typeof MEDIA_VARIANTS)[number];

// Where an upload waits, as given, until it is checked. It is never public and
// never kept. The organisation is in the key, so that finishing an upload can
// only ever reach what that organisation's own people started.
export const uploadKey = (organisationId: string, id: string) =>
  `media/${organisationId}/${id}/upload`;

// Where one size of an image is kept.
export const variantKey = (id: string, variant: MediaVariant, type: MediaType) =>
  `media/${id}/${variant}.${MEDIA_TYPES[type]}`;

// How long the link that shows a thumbnail to the one who owns it lasts: longer
// than a page is open, so that it is not found broken part way through.
export const SHOWN_LINK_SECONDS = 3600;
