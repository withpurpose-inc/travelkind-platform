// @vitest-environment happy-dom
// The page for organisations that might host keeps the wireframe's sections,
// order and wording, and leads to Host sign-up.
import { beforeEach, describe, expect, it } from "vitest";
import ForHosts, { metadata } from "@/app/(public)/for-hosts/page";
import { siteCopy } from "@/features/site/copy";
import { hrefs, render, sectionHeadings, texts } from "./render";

const copy = siteCopy.hosts;
let page: HTMLElement;
beforeEach(async () => {
  page = await render(<ForHosts />);
});

describe("the page for host organisations", () => {
  it("is titled and described, as the wireframe is", () => {
    expect(metadata).toEqual({ title: copy.title, description: copy.description });
  });

  it("has the three sections in the wireframe's order, with one first-level heading", () => {
    const sections = [...page.querySelectorAll(":scope > section")];
    expect(sectionHeadings(page)).toEqual(["H1", "H2", "H2"]);
    expect(texts(page, "h1")).toEqual(["Your organisation.Your priorities."]);
    expect(page.querySelectorAll("h1 br")).toHaveLength(1);
    expect(page.querySelector("h1")?.previousElementSibling?.textContent).toBe(copy.eyebrow);
    expect(texts(page, "h2")).toEqual([copy.journey.title, copy.practical.title]);
    for (const section of sections.slice(1)) {
      expect(section.getAttribute("aria-labelledby")).toBe(section.querySelector("h2")?.id);
    }
  });

  it("leads to Host sign-up, with the Host role chosen, and to signing in, and back home", () => {
    expect(hrefs(page, "a")).toEqual(["/", "/sign-up?role=host", "/sign-in"]);
    expect(texts(page, "a")).toEqual([copy.back, `${copy.create}→`, copy.signIn]);
  });

  it("lists the three stages in order, numbered, then what follows them", () => {
    expect(texts(page, "ol > li span")).toEqual(copy.journey.steps.map(({ label }) => label));
    expect(texts(page, "ol > li h3")).toEqual(copy.journey.steps.map(({ title }) => title));
    expect(texts(page, "h3").at(-1)).toBe(copy.journey.followup.title);
  });

  it("keeps the wording that isn't supplied marked as a placeholder", () => {
    const placeholders = texts(page, "p").filter((text) => text.startsWith("["));
    expect(placeholders).toEqual([copy.placeholder]);
    expect(copy.placeholder).toMatch(/\]$/);
  });

  it("says nothing of a fee: there is no Host fee in the MVP", () => {
    expect(page.textContent?.toLowerCase()).not.toMatch(/\bfee/);
    expect(page.textContent?.toLowerCase()).not.toContain("joining fee");
  });

  it("tells of the arrangements and who is paid what", () => {
    for (const paragraph of copy.practical.paragraphs)
      expect(page.textContent).toContain(paragraph);
  });
});
