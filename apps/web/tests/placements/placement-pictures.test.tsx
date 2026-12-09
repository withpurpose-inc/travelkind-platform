// @vitest-environment happy-dom
// The images of a placement in the page a volunteer reads.
import { currentForm, type Pictures } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { placementsCopy } from "@/features/placements/copy";
import { PlacementView } from "@/features/placements/placement-view";
import { render, texts } from "../site/render";

const { pictures: words } = placementsCopy;
const form = currentForm("placement");
const picture = (name: string, widths: number[] = [320, 800, 1600]) => ({
  altText: `About ${name}`,
  width: 2000,
  height: 1000,
  sources: widths.map((width) => ({ url: `https://files.test/${name}-${width}.jpg`, width })),
});
const PICTURES: Pictures = { logo: picture("logo"), photos: [picture("one"), picture("two")] };
const draw = (pictures?: Pictures, answers = {}) =>
  render(
    <PlacementView
      form={form}
      answers={{ title: "Made-up placement", ...answers }}
      number={7}
      host="Made-up Trust"
      pictures={pictures}
    />,
  );
const images = (page: HTMLElement) => [...page.querySelectorAll("img")];

describe("the images of a placement", () => {
  it("are shown in the section of the images, beside what it says, each under its name", async () => {
    const page = await draw(PICTURES, { organisation_context: "Made-up context." });
    const card = [...page.querySelectorAll("section")].find(
      (each) => each.querySelector("h2")?.textContent === "Organisation and images",
    );
    expect(card?.textContent).toContain("Made-up context.");
    expect(images(card as HTMLElement)).toHaveLength(3);
    expect(texts(card as HTMLElement, "figcaption")).toEqual([words.logo, words.photo, words.more]);
  });

  it("each come in every size, for the browser to choose by the screen, and load as scrolled to", async () => {
    const page = await draw(PICTURES);
    const [logo, one] = images(page);
    expect(one.getAttribute("srcset")).toBe(
      "https://files.test/one-320.jpg 320w, https://files.test/one-800.jpg 800w, https://files.test/one-1600.jpg 1600w",
    );
    // The widest, for a browser that reads no sizes.
    expect(one.getAttribute("src")).toBe("https://files.test/one-1600.jpg");
    expect(one.getAttribute("sizes")).toContain("100vw");
    expect(logo.getAttribute("sizes")).toBe("12rem");
    for (const each of images(page)) {
      expect(each.getAttribute("loading")).toBe("lazy");
      expect(each.getAttribute("decoding")).toBe("async");
      // Room is kept for it before it is there.
      expect(each.getAttribute("width")).toBe("2000");
      expect(each.getAttribute("height")).toBe("1000");
    }
  });

  it("are described for those who cannot see them, and the description is not read twice", async () => {
    const page = await draw(PICTURES);
    expect(images(page).map((each) => each.alt)).toEqual(["About logo", "About one", "About two"]);
    const captions = [...page.querySelectorAll("figure p")];
    expect(captions.map((each) => each.textContent)).toEqual([
      "About logo",
      "About one",
      "About two",
    ]);
    expect(captions.every((each) => each.getAttribute("aria-hidden") === "true")).toBe(true);
  });

  it("are shown with a photo alone, or a logo alone, as the one named", async () => {
    const photoOnly = await draw({ photos: [picture("one")] });
    expect(texts(photoOnly, "figcaption")).toEqual([words.photo]);
    const logoOnly = await draw({ logo: picture("logo"), photos: [] });
    expect(texts(logoOnly, "figcaption")).toEqual([words.logo]);
  });

  it("have a section of their own where nothing is answered in it, in the form's order", async () => {
    const page = await draw(PICTURES, { host_need: "Made-up need." });
    const headings = texts(page, "main section h2, section h2");
    expect(headings.indexOf("Organisation and images")).toBeGreaterThan(-1);
    expect(headings.indexOf("Organisation and images")).toBeLessThan(
      headings.indexOf("Need and contribution"),
    );
    expect(images(page)).toHaveLength(3);
    // No list of answers with nothing in it.
    const card = [...page.querySelectorAll("section")].find(
      (each) => each.querySelector("h2")?.textContent === "Organisation and images",
    );
    expect(card?.querySelector("dl")).toBeNull();
  });

  it("leave no section of their own, and no figure, when there are none", async () => {
    for (const none of [undefined, { photos: [] }] as const) {
      const page = await draw(none, { host_need: "Made-up need." });
      expect(images(page)).toEqual([]);
      expect(texts(page, "h2")).not.toContain("Organisation and images");
    }
  });
});
