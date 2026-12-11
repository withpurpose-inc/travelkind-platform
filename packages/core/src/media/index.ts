// Images: which are taken, how they are kept and what is said about each.
export {
  ALT_TEXT_MAX_LENGTH,
  altTextProblem,
  declaredProblem,
  isMediaType,
  isPhotoSlot,
  MAX_MEDIA_BYTES,
  MAX_MEDIA_PIXELS,
  MEDIA_KINDS,
  MEDIA_TYPES,
  mediaProblem,
  PHOTO_SLOTS,
  sniffMediaType,
  type AltTextProblem,
  type MediaKind,
  type MediaProblem,
  type MediaType,
  type PhotoSlot,
} from "./rules";
export {
  MEDIA_FOLDER,
  MEDIA_VARIANTS,
  MEDIA_SIZES,
  MEDIA_WIDTHS,
  SHOWN_LINK_SECONDS,
  readMediaKey,
  uploadKey,
  variantKey,
  type MediaKey,
  type MediaVariant,
  type MediaWidth,
} from "./variants";
export type { Logo, Media, MediaDraft, Photo } from "./model";
export {
  NO_PICTURES,
  publicAddress,
  sharedKeys,
  showPictures,
  signedAddress,
  snapshotOf,
  type AddressOf,
  type ImageSnapshot,
  type Picture,
  type PictureSource,
  type Pictures,
} from "./snapshot";
export type { MediaRepository } from "./repository";
export {
  discardFiles,
  finishUpload,
  receiveUpload,
  startUpload,
  UPLOAD_LINK_SECONDS,
  type Finished,
  type MediaWork,
  type Received,
  type Started,
  type UploadProblem,
} from "./upload";
export { SWEEP_BATCH, sweepUnusedMedia, type Swept } from "./sweep";
