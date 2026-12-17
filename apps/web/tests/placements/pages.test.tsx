// @vitest-environment happy-dom
// A Host's list of placements, and the placements on the dashboard.
import { PLACEMENT_STATUSES } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { services } from "./page-mocks";
import HostDashboard from "@/app/host/page";
import Placements from "@/app/host/placements/page";
import { placementsCopy } from "@/features/placements/copy";
import { held } from "../host/organisation";
import { hrefs, render, texts, tones } from "../site/render";
import { placed } from "./placement";

const { own } = services.organisations;
const { countOwn, listOwn } = services.placements;
const found = (items: unknown[], more = {}) =>
  listOwn.mockResolvedValue({ items, page: 1, hasMore: false, ...more });
const active = () => own.mockResolvedValue({ outcome: "found", organisation: held("active") });
const list = async (query: Record<string, string> = {}) =>
  render(await Placements({ searchParams: Promise.resolve(query) } as never));
const dashboard = async () => render(await HostDashboard());

beforeEach(() => {
  vi.resetAllMocks();
  active();
  countOwn.mockResolvedValue({});
  found([]);
});

describe("the list of placements", () => {
  it("shows each with its reference, status, last change and one thing to do", async () => {
    found(PLACEMENT_STATUSES.map((status, at) => placed(status, { id: `p${at}`, number: at + 1 })));
    countOwn.mockResolvedValue({ draft: 2, published: 3 });
    const page = await list();
    expect(texts(page, "li h2")[0]).toBe("PLC-001 · Made-up placement");
    expect(tones(page)).toEqual([
      "neutral",
      "progress",
      "progress",
      "attention",
      "positive",
      "neutral",
    ]);
    expect(page.textContent).toContain(`${placementsCopy.changed} 2 Jan 2030`);
    const { actions } = placementsCopy;
    const ways = [...page.querySelectorAll("main li a, ul.grid li a")];
    // Each has its one thing to do, and the way to where it stands.
    expect(ways.map((link) => link.firstChild?.textContent)).toEqual(
      [
        actions.continue,
        actions.viewSubmitted,
        actions.viewSubmitted,
        actions.revise,
        actions.view,
        actions.view,
      ].flatMap((main) => [main, actions.status]),
    );
    expect(ways.map((link) => link.getAttribute("href"))).toEqual(
      ["edit", "preview", "preview", "edit", "preview", "preview"].flatMap((way, at) => [
        `/host/placements/p${at}/${way}`,
        `/host/placements/p${at}`,
      ]),
    );
    // Told apart where the words are the same.
    expect(ways[2].textContent).toContain("PLC-002 · Made-up placement");
    // The sidebar counts them.
    expect(texts(page, 'nav a[href="/host/placements"]')).toEqual([`${placementsCopy.link}5`]);
  });

  it("calls one with no title an untitled draft", async () => {
    found([placed("draft", { answers: {} })]);
    expect(texts(await list(), "li h2")).toEqual([`PLC-007 · ${placementsCopy.untitled}`]);
  });

  it("offers a new one with a form, and says when there are none", async () => {
    const page = await list();
    expect(page.querySelector("form button")?.textContent).toContain(placementsCopy.create);
    expect(page.textContent).toContain(placementsCopy.none);
    // No count where there is nothing to count.
    expect(texts(page, 'nav a[href="/host/placements"]')).toEqual([placementsCopy.link]);
    expect(page.querySelector(`nav[aria-label="${placementsCopy.pager.label}"]`)).toBeNull();
  });

  it("asks for the page the address names, and leads between them", async () => {
    found([placed()], { page: 2, hasMore: true });
    const page = await list({ page: "2" });
    expect(listOwn).toHaveBeenCalledWith(expect.anything(), 2);
    expect(hrefs(page, `nav[aria-label="${placementsCopy.pager.label}"] a`)).toEqual([
      "/host/placements",
      "/host/placements?page=3",
    ]);
    await list({ page: "nonsense" });
    expect(listOwn).toHaveBeenLastCalledWith(expect.anything(), 1);
  });

  it.each(["draft", "ready_to_sign"] as const)(
    "offers nothing to make while the organisation is %s",
    async (status) => {
      own.mockResolvedValue({ outcome: "found", organisation: held(status) });
      const page = await list();
      expect(page.querySelector("form")).toBeNull();
      expect(page.textContent).toContain(placementsCopy.locked);
      expect(hrefs(page, "nav a")).not.toContain("/host/placements");
    },
  );

  it("asks nothing of a person with no organisation yet", async () => {
    own.mockResolvedValue({ outcome: "none" });
    const page = await list();
    expect(page.textContent).toContain(placementsCopy.locked);
    expect(listOwn).not.toHaveBeenCalled();
    expect(countOwn).not.toHaveBeenCalled();
  });

  it("is no page to someone who may not have an organisation", async () => {
    own.mockResolvedValue({ outcome: "denied" });
    await expect(list()).rejects.toThrow("no such page");
  });
});

describe("the dashboard's placements", () => {
  it("asks an active Host to develop one, with a button", async () => {
    const page = await dashboard();
    expect(texts(page, "h2")[0]).toBe(placementsCopy.nextAction.title);
    expect(page.querySelector("form button")?.textContent).toContain(placementsCopy.create);
    expect(page.textContent).toContain(placementsCopy.none);
    // Nothing to total yet.
    expect(page.querySelector(`[aria-label="${placementsCopy.stats.label}"]`)).toBeNull();
  });

  it("totals them, and shows the latest three with the way to all", async () => {
    countOwn.mockResolvedValue({ draft: 1, submitted: 2, under_review: 1, published: 1 });
    found([1, 2, 3, 4].map((number) => placed("draft", { id: `p${number}`, number })));
    const page = await dashboard();
    const stats = page.querySelector(`[aria-label="${placementsCopy.stats.label}"]`)!;
    expect(texts(stats, "strong")).toEqual(["5", "3", "1", "0"]);
    expect(hrefs(stats, "a")).toEqual([...Array(3).fill("/host/placements"), "/host/applications"]);
    expect(texts(page, "li h3")).toEqual([
      "PLC-001 · Made-up placement",
      "PLC-002 · Made-up placement",
      "PLC-003 · Made-up placement",
    ]);
    expect(texts(page, "a")).toContain(placementsCopy.all);
  });

  it("offers none until the organisation is active", async () => {
    own.mockResolvedValue({ outcome: "found", organisation: held("ready_to_sign") });
    const page = await dashboard();
    expect(page.querySelector("form")).toBeNull();
    expect(page.textContent).toContain(placementsCopy.locked);
    expect(listOwn).not.toHaveBeenCalled();
  });
});
