// @vitest-environment happy-dom
// The home page keeps the wireframe's sections, order and wording.
import { beforeEach, describe, expect, it } from "vitest";
import Home from "@/app/(public)/page";
import { headerLinks } from "@/features/site/routes";
import { hrefs, render, texts } from "./render";

let page: HTMLElement;
beforeEach(async () => {
  page = await render(<Home />);
});

describe("home page", () => {
  it("has the three sections in the wireframe's order", () => {
    const sections = [...page.querySelectorAll(":scope > section")];
    expect(sections.map((section) => section.querySelector("h1, h2")?.tagName)).toEqual([
      "H1",
      "H2",
      "H2",
    ]);
    expect(sections.map((section) => section.id)).toEqual(["", "how-it-works", "about"]);
  });

  it("has one first-level heading and the wireframe's headings", () => {
    expect(texts(page, "h1")).toEqual(["Your skills.A locally defined need."]);
    expect(texts(page, "h2")).toEqual([
      "How volunteering with TravelKind works",
      "Useful expertise.Local leadership.",
    ]);
  });

  it("keeps the line breaks of the two stacked headings", () => {
    expect(page.querySelectorAll("h1 br")).toHaveLength(1);
    expect(page.querySelectorAll("#about h2 br")).toHaveLength(1);
  });

  it("lists the three steps in order, numbered", () => {
    expect(texts(page, "ol > li h3")).toEqual([
      "Explore the need",
      "Apply and find the fit",
      "Decide, then prepare",
    ]);
    expect(texts(page, "ol > li > span")).toEqual(["01", "02", "03"]);
    // Read aloud too: an unstyled list is not announced as numbered everywhere.
    expect(page.querySelectorAll("ol [aria-hidden]")).toHaveLength(0);
  });

  it("has a section for every home link in the header", () => {
    const anchors = headerLinks.map((link) => link.href).filter((href) => href.startsWith("/#"));
    expect(anchors).toHaveLength(2);
    expect(anchors.filter((href) => !page.querySelector(href.slice(1)))).toEqual([]);
  });

  it("names the how-it-works section by its heading", () => {
    const section = page.querySelector("#how-it-works");
    const label = section?.getAttribute("aria-labelledby") ?? "";
    expect(section?.querySelector(`#${label}`)?.tagName).toBe("H2");
  });

  it("has one main action, to the placements", () => {
    expect(hrefs(page, "a")).toEqual(["/placements"]);
    expect(page.querySelector("a")?.textContent).toBe("Find a placement→");
    expect(page.querySelector("a [aria-hidden]")?.textContent).toBe("→");
  });

  it("keeps the unsupplied wording marked as placeholders", () => {
    const placeholders = texts(page, "p").filter((text) => text.startsWith("["));
    expect(placeholders).toHaveLength(2);
    for (const text of placeholders) expect(text).toMatch(/\]$/);
  });
});
