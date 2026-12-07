// @vitest-environment happy-dom
// What the public pages are built from: the mountains, the opening above them and
// a journey's cards.
import { describe, expect, it } from "vitest";
import { MountainRange } from "@/ui/mountain-range";
import { PageHero } from "@/ui/page-hero";
import { JourneyCards } from "@/ui/journey-cards";
import { render, texts } from "../site/render";

describe("the mountains", () => {
  const drawn = async () => (await render(<MountainRange />)).querySelector("svg")!;
  // What a path of triangles reaches, across and down.
  const extent = (path: string) => {
    const starts = [...path.matchAll(/M(-?[\d.]+) (-?[\d.]+)h([\d.]+)L(-?[\d.]+) (-?[\d.]+)Z/g)];
    const xs = starts.flatMap(([, x, , side]) => [Number(x), Number(x) + Number(side)]);
    const ys = starts.flatMap(([, , y, , , tip]) => [Number(y), Number(tip)]);
    // Each triangle's flat side: how far down it is, and from where to where.
    const sides = starts.map(([, x, y, side]) => ({
      y: Number(y),
      from: Number(x),
      to: Number(x) + Number(side),
    }));
    return { count: starts.length, xs, ys, sides };
  };
  const faces = (svg: Element, fill: string) =>
    extent(svg.querySelector(`path.fill-${fill}`)!.getAttribute("d")!);

  it("are decoration, read out to nobody and never focused", async () => {
    const svg = await drawn();
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    expect(svg.getAttribute("focusable")).toBe("false");
    expect(svg.textContent).toBe("");
  });

  it("fill the picture from side to side, from its top to its foot", async () => {
    const svg = await drawn();
    const [left, top, width, height] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    // The ground's half triangles run past each side, so no gap shows there.
    const ground = faces(svg, "peak");
    expect(Math.min(...ground.xs)).toBeLessThanOrEqual(left);
    expect(Math.max(...ground.xs)).toBeGreaterThanOrEqual(left + width);
    expect(Math.max(...ground.ys)).toBeCloseTo(top + height);
    // No mountain does: each is whole. Their faces stand above the ground's row.
    const above = ground.sides.filter(({ y }) => y < top + height - 1);
    expect(Math.min(...above.map(({ from }) => from))).toBeGreaterThanOrEqual(left);
    expect(Math.max(...above.map(({ to }) => to))).toBeLessThanOrEqual(left + width);
    expect(Math.min(...faces(svg, "snow").ys)).toBeCloseTo(top);
  });

  it("have one white tip for each of thirteen peaks, all above their lower faces", async () => {
    const svg = await drawn();
    const snow = faces(svg, "snow");
    expect(snow.count).toBe(13);
    expect(faces(svg, "peak-shade").count).toBe(49);
    expect(Math.min(...snow.ys)).toBeLessThan(Math.min(...faces(svg, "peak-shade").ys));
  });

  it("set the sun in the middle, behind them", async () => {
    const svg = await drawn();
    const [left, , width] = svg.getAttribute("viewBox")!.split(" ").map(Number);
    const sun = svg.firstElementChild!;
    expect(sun.tagName).toBe("circle");
    expect(Number(sun.getAttribute("cx"))).toBe(left + width / 2);
  });
});

describe("a public page's opening", () => {
  const hero = (before?: string) =>
    render(
      <PageHero
        before={before}
        eyebrow="Label"
        lines={["One", "Two"]}
        intro="Intro"
        placeholder="[Words]"
        actions={<button type="button">Go</button>}
        note="Note"
      />,
    );

  it("tells its words in order, then shows the mountains", async () => {
    const page = await hero("Back");
    expect(page.querySelector("section > div")!.textContent).toBe(
      "BackLabelOneTwoIntro[Words]GoNote",
    );
    expect(page.querySelectorAll("h1 br")).toHaveLength(1);
    expect(page.querySelector("section")!.lastElementChild!.tagName).toBe("svg");
  });

  it("puts nothing before the label unless given", async () => {
    const page = await hero();
    expect(page.querySelector("h1")!.parentElement!.firstElementChild!.textContent).toBe("Label");
  });
});

describe("a journey's cards", () => {
  const stages = [
    { marker: "01", title: "First", body: "Begin" },
    { marker: "02", title: "Second", body: "Go on" },
  ];

  it("are listed in order, each with its marker read out", async () => {
    const page = await render(<JourneyCards stages={stages} />);
    expect(texts(page, "ol > li")).toEqual(["01FirstBegin", "02SecondGo on"]);
    expect(texts(page, "ol > li > h3")).toEqual(["First", "Second"]);
    expect(page.querySelector("[aria-hidden]")).toBeNull();
  });

  it("is an empty list where there are none", async () => {
    const page = await render(<JourneyCards stages={[]} />);
    expect(page.querySelector("ol")!.children).toHaveLength(0);
  });
});
