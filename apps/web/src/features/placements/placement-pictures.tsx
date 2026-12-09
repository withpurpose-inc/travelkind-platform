// The images of a placement as a volunteer sees them: the organisation's logo and
// the photos, each with what it shows. Each is sent in the size that fits the
// screen and loaded as it is scrolled to, so that a phone on a slow connection
// is not sent a photograph made for a wall.
import type { Picture, Pictures } from "@travelkind/core";
import { placementsCopy } from "./copy";

const { pictures: words } = placementsCopy;

// Where the photo is shown, for the browser to choose a size before the layout is
// known: the width of the page's column on a wide screen, else of the screen.
const PHOTO_SIZES = "(min-width: 64rem) 40rem, 100vw";
const LOGO_SIZES = "12rem";

function SizedPicture({ picture, sizes, className }: Props & { sizes: string; className: string }) {
  const { sources, altText, width, height } = picture;
  return (
    // The files are kept on a storage of their own, by a link that may expire, and
    // are already made into the sizes: an image service has nothing to add.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={sources[sources.length - 1].url}
      srcSet={sources.map(({ url, width: wide }) => `${url} ${wide}w`).join(", ")}
      sizes={sizes}
      width={width}
      height={height}
      alt={altText}
      loading="lazy"
      decoding="async"
      className={className}
    />
  );
}

type Props = Readonly<{ picture: Picture }>;

function Figure({
  title,
  children,
  picture,
}: Props & Readonly<{ title: string; children: React.ReactNode }>) {
  return (
    <figure className="m-0">
      <figcaption className="mb-2 text-caption font-semibold">{title}</figcaption>
      {children}
      {/* The description is on the image for those who cannot see it. */}
      <p aria-hidden className="mt-2 text-note">
        {picture.altText}
      </p>
    </figure>
  );
}

export function PlacementPictures({ pictures }: Readonly<{ pictures: Pictures }>) {
  const { logo, photos } = pictures;
  return (
    <div className="grid gap-6">
      {logo && (
        <Figure title={words.logo} picture={logo}>
          <SizedPicture
            picture={logo}
            sizes={LOGO_SIZES}
            className="h-auto max-h-24 w-auto max-w-48 rounded-control border border-line bg-raised object-contain p-2"
          />
        </Figure>
      )}
      {photos.map((photo, at) => (
        <Figure key={at} title={at === 0 ? words.photo : words.more} picture={photo}>
          <SizedPicture
            picture={photo}
            sizes={PHOTO_SIZES}
            className="h-auto max-h-112 w-full rounded-panel border border-line bg-sunken object-contain"
          />
        </Figure>
      ))}
    </div>
  );
}

export const hasPictures = ({ logo, photos }: Pictures) => logo !== undefined || photos.length > 0;
