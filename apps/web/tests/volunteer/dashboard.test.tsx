// @vitest-environment happy-dom
// The Volunteer's dashboard.
import { describe, expect, it, vi } from "vitest";
import VolunteerDashboard from "@/app/volunteer/page";
import { volunteerCopy } from "@/features/volunteer/copy";
import { hrefs, panelOf, render, texts } from "../site/render";

vi.mock("@/server/guard", () => ({ requireRole: vi.fn(), hasRole: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => "/volunteer" }));

const shown = async () => render(await VolunteerDashboard());

describe("the Volunteer dashboard", () => {
  it("leads to finding a placement, beside links to its pages", async () => {
    const page = await shown();
    expect(texts(page, "h1")).toEqual([volunteerCopy.heading]);
    expect(texts(page, "header p")).toContain(
      `${volunteerCopy.status.label}: ${volunteerCopy.status.new}`,
    );
    expect(hrefs(page, "nav a")).toEqual(["/volunteer", "/placements"]);
    expect(hrefs(page, 'nav a[aria-current="page"]')).toEqual(["/volunteer"]);
    const next = [...page.querySelectorAll("a")].filter((link) => !link.closest("nav"));
    expect(next.map((link) => link.getAttribute("href"))).toEqual(["/placements"]);
  });

  it("shows its lists empty, with nothing to be done to them", async () => {
    const page = await shown();
    for (const { title, none } of [volunteerCopy.applications, volunteerCopy.saved]) {
      expect(panelOf(page, title)?.textContent).toBe(`${title}${none}`);
    }
    expect(page.querySelector("form, button, input")).toBeNull();
  });

  it("starts everyone at the first stage, none behind them", async () => {
    const stages = [...(await shown()).querySelectorAll("ol > li")];
    expect(stages).toHaveLength(volunteerCopy.journey.stages.length);
    expect(stages.map((one) => one.getAttribute("aria-current"))).toEqual(
      stages.map((_, at) => (at === 0 ? "step" : null)),
    );
    expect(stages.some((one) => one.textContent?.includes(volunteerCopy.journey.done))).toBe(false);
  });
});
