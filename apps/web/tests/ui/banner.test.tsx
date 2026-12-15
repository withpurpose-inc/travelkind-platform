// @vitest-environment happy-dom
// What a page says before the rest of it.
import { describe, expect, it } from "vitest";
import { Banner } from "@/ui/workspace/banner";
import { TONES, type Tone } from "@/ui/workspace/tones";
import { hrefs, render, texts } from "../site/render";

describe("a banner", () => {
  it("is named by its title, and says its words", async () => {
    const page = await render(
      <Banner tone="attention" title="Stuck">
        Because of this
      </Banner>,
    );
    const banner = page.querySelector('section[aria-label="Stuck"]');
    expect(texts(banner!, "h2")).toEqual(["Stuck"]);
    expect(texts(banner!, "p")).toEqual(["Because of this"]);
  });

  it.each(Object.keys(TONES) as Tone[])("takes the colours of the %s tone", async (tone) => {
    const page = await render(
      <Banner tone={tone} title="Stuck">
        Because
      </Banner>,
    );
    expect(page.querySelector("section")?.className).toContain(TONES[tone]);
  });

  it("leads on, where it is given a way", async () => {
    const page = await render(
      <Banner tone="attention" title="Stuck" action={{ href: "/fix", label: "Fix it" }}>
        Because
      </Banner>,
    );
    expect(hrefs(page, "a")).toEqual(["/fix"]);
    expect(texts(page, "a")).toEqual(["Fix it"]);
  });

  it("has no link where it is given no way", async () => {
    const page = await render(
      <Banner tone="attention" title="Stuck">
        Because
      </Banner>,
    );
    expect(page.querySelector("a")).toBeNull();
  });
});
