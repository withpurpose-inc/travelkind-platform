// A QR code to scan, drawn from the picture the server made of it.

// The squares along each side, and the outline of the dark ones in those units.
export type QrPicture = Readonly<{ size: number; path: string }>;

// The clear squares a reader needs around the code, as the standard sets them.
const MARGIN = 4;

export function QrCode({ picture, label }: Readonly<{ picture: QrPicture; label: string }>) {
  const across = picture.size + 2 * MARGIN;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`${-MARGIN} ${-MARGIN} ${across} ${across}`}
      shapeRendering="crispEdges"
      className="aspect-square w-56 max-w-full rounded-control border border-line"
    >
      <rect x={-MARGIN} y={-MARGIN} width={across} height={across} className="fill-raised" />
      <path d={picture.path} className="fill-ink" />
    </svg>
  );
}
