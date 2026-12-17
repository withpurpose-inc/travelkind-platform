// @vitest-environment happy-dom
// The Volunteer's dashboard.
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import VolunteerDashboard from "@/app/volunteer/page";
import { myApplicationsCopy } from "@/features/my-applications/copy";
import { savedCopy } from "@/features/saved/copy";
import { volunteerCopy } from "@/features/volunteer/copy";
import { listed } from "../my-applications/applications";
import { hrefs, panelOf, render, texts } from "../site/render";

const services = vi.hoisted(() => ({
  placements: { bookmarks: { list: vi.fn(), count: vi.fn() } },
  applications: { read: { myApplications: vi.fn(), countMine: vi.fn() } },
  forms: { form: vi.fn() },
}));
const actor = vi.hoisted(() => ({ userId: "volunteer" }));
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("@/server/guard", () => ({ requireRole: vi.fn(async () => actor), hasRole: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/volunteer",
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
  notFound: () => {
    throw new Error("no such page");
  },
}));

const form = currentForm("placement");
const LISTED = {
  number: 7,
  slug: "records-7",
  placement: { number: 7, slug: "records-7", answers: { title: "Records" }, host: "Made-up Trust" },
};
const GONE = { number: 8, slug: "gone-8" };
const list = (items: object[] = [], page = 1, hasMore = false) => ({ items, page, hasMore });
const shown = async (params: Record<string, string | string[]> = {}) =>
  render(await VolunteerDashboard({ searchParams: Promise.resolve(params) } as never));

beforeEach(() => {
  services.forms.form.mockReset().mockResolvedValue(form);
  services.placements.bookmarks.list.mockReset().mockResolvedValue(list());
  services.placements.bookmarks.count.mockReset().mockResolvedValue(0);
  services.applications.read.countMine.mockReset().mockResolvedValue({});
  services.applications.read.myApplications.mockReset().mockResolvedValue(list());
});

describe("the Volunteer dashboard", () => {
  it("leads to finding a placement, beside links to its pages", async () => {
    const page = await shown();
    expect(texts(page, "h1")).toEqual([volunteerCopy.heading]);
    expect(texts(page, "header p")).toContain(
      `${volunteerCopy.status.label}: ${volunteerCopy.status.new}`,
    );
    expect(hrefs(page, "nav a")).toEqual([
      "/volunteer",
      "/placements",
      "/volunteer#saved",
      "/volunteer/applications",
    ]);
    expect(hrefs(page, 'nav a[aria-current="page"]')).toEqual(["/volunteer"]);
    const next = [...page.querySelectorAll("a")].filter((link) => !link.closest("nav"));
    expect(next.map((link) => link.getAttribute("href"))).toEqual(["/placements"]);
  });

  it("shows its lists empty, with nothing to be done to them", async () => {
    const page = await shown();
    const saved = { title: savedCopy.section, none: savedCopy.none };
    for (const { title, none } of [myApplicationsCopy, saved]) {
      expect(panelOf(page, title)?.textContent).toBe(`${title}${none}`);
    }
    expect(page.querySelector("form, button, input")).toBeNull();
  });

  it("lists what is saved, each to be removed, and counts them beside the link", async () => {
    services.placements.bookmarks.list.mockResolvedValue(list([LISTED, GONE]));
    services.placements.bookmarks.count.mockResolvedValue(2);
    const page = await shown();
    expect(services.placements.bookmarks.list).toHaveBeenCalledWith(actor, 1, form);
    expect(page.querySelector('nav a[href="/volunteer#saved"]')?.textContent).toBe(
      `${savedCopy.section}2`,
    );
    const [live, gone] = [...page.querySelectorAll("#saved li")];
    expect(live.textContent).toContain("Records");
    expect(live.querySelector("a")?.getAttribute("href")).toBe("/placements/records-7");
    expect(gone.textContent).toContain(`PLC-008${savedCopy.gone}`);
    expect(gone.querySelector("a")).toBeNull();
    expect(
      [live, gone].map((one) => [
        one.querySelector("input")?.value,
        one.querySelector("button")?.getAttribute("aria-label"),
      ]),
    ).toEqual([
      ["records-7", `${savedCopy.remove}: Records`],
      ["gone-8", `${savedCopy.remove}: PLC-008`],
    ]);
    // Where a saved one is found is not said on the list itself.
    expect(page.textContent).not.toContain(savedCopy.saved);
  });

  it("leads through the pages of a long list", async () => {
    services.placements.bookmarks.list.mockResolvedValue(list([LISTED], 2, true));
    const page = await shown({ page: "2" });
    expect(services.placements.bookmarks.list).toHaveBeenCalledWith(actor, 2, form);
    expect(hrefs(page, "#saved nav a")).toEqual(["/volunteer", "/volunteer?page=3"]);
  });

  it("goes back to the first page from one past the end", async () => {
    await expect(shown({ page: "3" })).rejects.toThrow("redirected to /volunteer");
  });

  it("is no page where core refuses the list", async () => {
    services.placements.bookmarks.list.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
  });

  it("starts everyone at the first stage, none behind them", async () => {
    const stages = [...(await shown()).querySelectorAll("ol > li")];
    expect(stages).toHaveLength(volunteerCopy.journey.stages.length);
    expect(stages.map((one) => one.getAttribute("aria-current"))).toEqual(
      stages.map((_, at) => (at === 0 ? "step" : null)),
    );
    expect(stages.some((one) => one.textContent?.includes(volunteerCopy.journey.done))).toBe(false);
  });

  const { myApplications, countMine } = services.applications.read;
  const stageOf = (page: ParentNode) =>
    [...page.querySelectorAll("ol > li")].findIndex(
      (one) => one.getAttribute("aria-current") === "step",
    );
  const has = (counts: object, items: object[]) => {
    countMine.mockResolvedValue(counts);
    myApplications.mockResolvedValue(list(items));
  };

  it("shows the latest three applications, their number and the way to all", async () => {
    has(
      { submitted: 4 },
      ["a1", "a2", "a3", "a4"].map((id) => listed("submitted", id, id)),
    );
    services.placements.bookmarks.count.mockResolvedValue(1);
    const page = await shown();
    expect(texts(page, "h3")).toEqual(["a1", "a2", "a3"]);
    const stats = page.querySelector(`ul[aria-label="${volunteerCopy.stats.label}"]`)!;
    expect(texts(stats, "a")).toEqual([
      `1${volunteerCopy.stats.saved}`,
      `4${volunteerCopy.stats.applications}`,
    ]);
    expect(hrefs(stats, "a")).toEqual(["/volunteer#saved", "/volunteer/applications"]);
    expect(page.textContent).toContain(myApplicationsCopy.every);
    expect(texts(page, "header p")).not.toContain(
      `${volunteerCopy.status.label}: ${volunteerCopy.status.new}`,
    );
    expect(stageOf(page)).toBe(2);
  });

  it("puts an offer that waits on them first, however long ago it was made", async () => {
    countMine.mockResolvedValue({ submitted: 1, selected: 1 });
    myApplications.mockImplementation(async (_, __, which) =>
      which ? list([listed("selected", "old", "Waiting")]) : list([listed("submitted")]),
    );
    const page = await shown();
    expect(myApplications).toHaveBeenCalledWith(actor, 1, { statuses: ["selected"] });
    expect(texts(page, "h2")[0]).toBe(volunteerCopy.offer.title("Waiting"));
    expect(page.querySelector("section a")?.getAttribute("href")).toBe(
      "/volunteer/applications/old",
    );
    expect(page.textContent).not.toContain(myApplicationsCopy.every);
    expect(stageOf(page)).toBe(3);
  });

  it.each([
    [{ draft: 1 }, 1],
    [{ withdrawn: 2 }, 0],
    [{ committed: 1, draft: 1 }, 4],
  ])("stands them as far as their furthest application: %o", async (counts, stage) => {
    has(counts, [listed()]);
    expect(stageOf(await shown())).toBe(stage);
    expect(myApplications).toHaveBeenCalledOnce();
  });

  it("is no page where core refuses their applications", async () => {
    myApplications.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
  });
});
