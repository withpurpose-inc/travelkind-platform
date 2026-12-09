// Images for tests, made and read with the same library as the adapter, which is
// the only place the library may be used.
import sharp from "sharp";

type Made = Readonly<{
  // EXIF orientation: 6 is a picture lying on its side.
  orientation?: number;
  // A camera's make and a place, as a phone records them.
  located?: boolean;
}>;

const FORMATS = {
  "image/jpeg": "jpeg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
} as const;

// The types it can make: those the app takes, and one it does not.
export type MadeType = keyof typeof FORMATS;

export async function makeImage(
  type: MadeType,
  width: number,
  height: number,
  { orientation, located }: Made = {},
): Promise<Uint8Array> {
  let image = sharp({
    create: { width, height, channels: 3, background: { r: 200, g: 40, b: 40 } },
  });
  if (located) {
    image = image.withExif({
      IFD0: { Make: "Phone maker" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "51/1 30/1 0/1" },
    });
  }
  if (orientation) image = image.withMetadata({ orientation });
  return new Uint8Array(await image.toFormat(FORMATS[type]).toBuffer());
}

// What an image records besides its picture.
export async function recordedIn(bytes: Uint8Array) {
  const { exif, xmp, iptc, orientation } = await sharp(bytes).metadata();
  return {
    exif: exif !== undefined,
    xmp: xmp !== undefined,
    iptc: iptc !== undefined,
    orientation,
  };
}
