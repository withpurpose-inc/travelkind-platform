// The brand artwork's mountains and sun, drawn from their lattice of triangles.
// Decoration only. A narrow screen shows the middle, where the sun is.

// Half a triangle's side, and a row's height.
const HALF = 10;
const ROW = HALF * Math.sqrt(3);

// Where each peak stands, in half-sides from the left one, and its rows.
const PEAKS = [
  [0, 3],
  [3, 4],
  [6, 3],
  [10, 3],
  [13, 4],
  [16, 3],
  [21, 2],
  [24, 3],
  [27, 4],
  [30, 3],
  [34, 3],
  [37, 4],
  [40, 3],
] as const;

const TALLEST = Math.max(...PEAKS.map(([, rows]) => rows));
const MIDDLE = (PEAKS[0][0] + PEAKS[PEAKS.length - 1][0]) / 2;
// Where the peaks stand, with a row of ground under them.
const FOOT = TALLEST * ROW;
const HEIGHT = FOOT + ROW;
// The outer peaks' slopes reach the sides.
const LEFT = -PEAKS[0][1] * HALF;
const WIDTH = 2 * (MIDDLE * HALF - LEFT);
const SUN = { radius: 2.8 * HALF, up: 3 * HALF };

const triangle = (x: number, y: number, tipY: number) =>
  `M${x - HALF} ${y}h${2 * HALF}L${x} ${tipY}Z`;

const upright = (x: number, top: number) => triangle(x, top + ROW, top);

// One mountain: its white tip, and the lighter and darker faces below.
function mountain([at, rows]: (typeof PEAKS)[number]) {
  const faces = { snow: "", peak: "", shade: "" };
  for (let row = 0; row < rows; row += 1) {
    const top = FOOT - (rows - row) * ROW;
    const left = (at - row) * HALF;
    for (let i = 0; i <= row; i += 1) {
      faces[row === 0 ? "snow" : "peak"] += upright(left + 2 * i * HALF, top);
      if (i < row) faces.shade += triangle(left + (2 * i + 1) * HALF, top, top + ROW);
    }
  }
  return faces;
}

const MOUNTAINS = PEAKS.map(mountain);
const joined = (face: "snow" | "peak" | "shade") => MOUNTAINS.map((each) => each[face]).join("");

const GROUND = Array.from({ length: WIDTH / (2 * HALF) + 1 }, (_, i) =>
  upright(LEFT + 2 * i * HALF, FOOT),
).join("");

export function MountainRange() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`${LEFT} 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax slice"
      className="block h-(--range-height) w-full bg-linear-to-b from-sunken to-sky"
    >
      <circle cx={MIDDLE * HALF} cy={FOOT - SUN.up} r={SUN.radius} className="rise-in fill-sun" />
      <rect x={LEFT} y={FOOT} width={WIDTH} height={ROW} className="fill-peak-shade" />
      <path d={joined("shade")} className="fill-peak-shade" />
      <path d={joined("peak") + GROUND} className="fill-peak" />
      <path d={joined("snow")} className="fill-snow" />
    </svg>
  );
}
