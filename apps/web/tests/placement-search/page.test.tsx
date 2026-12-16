// @vitest-environment happy-dom
// The placement search, as anyone reads it.
import { saving } from "../saved/saving-mock";
import { CRITERIA_TEXT_MAX, currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Placements, { metadata } from "@/app/(public)/placements/page";
import { hostCopy } from "@/features/host/copy";
import { placementsCopy } from "@/features/placements/copy";
import { searchCopy } from "@/features/placement-search/copy";
import { savedCopy } from "@/features/saved/copy";
import { hrefs, render, texts } from "../site/render";

const services = vi.hoisted(() => ({
  placements: { discover: { search: vi.fn() } },
  forms: { form: vi.fn() },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));

// The form as it is with terms in it.
const form = (() => {
  const base = currentForm("placement");
  return {
    ...base,
    sections: base.sections.map((section) => ({
      ...section,
      fields: section.fields.map((field) =>
        field.key === "expertise"
          ? {
              ...field,
              options: [
                { key: "health", label: "Health" },
                { key: "old", label: "Old area", retired: true },
              ],
            }
          : field,
      ),
    })),
  };
})();

const LISTED = {
  number: 7,
  slug: "records-7",
  answers: {
    title: "Records and training",
    location: "Made-up town",
    delivery_mode: "remote",
    short_summary: "A made-up summary.",
    duration: "Six weeks",
  },
  host: "Made-up Trust",
};
const found = (changes = {}) => ({ items: [LISTED], page: 1, pages: 1, total: 1, ...changes });
const shown = async (params: Record<string, string | string[]> = {}) =>
  render(await Placements({ searchParams: Promise.resolve(params) } as never));

beforeEach(() => {
  vi.resetAllMocks();
  services.forms.form.mockResolvedValue(form);
  services.placements.discover.search.mockResolvedValue(found());
});

describe("the placement search", () => {
  it("is titled, and searches by what the address says, as core makes it safe", async () => {
    expect(metadata).toMatchObject({ title: searchCopy.title });
    await shown({
      q: ["  records  ", "ignored"],
      mode: "teleport",
      expertise: "health",
      page: "2",
    });
    expect(services.placements.discover.search).toHaveBeenCalledWith(
      { q: "records", mode: undefined, location: undefined, expertise: "health", page: 2 },
      form,
    );
  });

  it("is a search form that asks by address, with what was asked kept in it", async () => {
    const page = await shown({
      q: "records",
      mode: "remote",
      location: "Kenya",
      expertise: "health",
    });
    const search = page.querySelector("form")!;
    expect(search.getAttribute("method")).toBe("get");
    expect(search.getAttribute("action")).toBe("/placements");
    expect(search.getAttribute("role")).toBe("search");
    expect(page.querySelector<HTMLInputElement>("input[name=q]")?.value).toBe("records");
    expect(page.querySelector<HTMLInputElement>("input[name=location]")?.value).toBe("Kenya");
    expect(page.querySelector<HTMLSelectElement>("select[name=mode]")?.value).toBe("remote");
    expect(page.querySelector<HTMLSelectElement>("select[name=expertise]")?.value).toBe("health");
    expect(texts(page, "label")).toEqual([
      searchCopy.filters.q.label,
      searchCopy.filters.mode.label,
      searchCopy.filters.location.label,
      searchCopy.filters.expertise.label,
    ]);
  });

  it("stops a box taking more than core will search by", async () => {
    const page = await shown();
    for (const name of ["q", "location"]) {
      expect(page.querySelector(`input[name=${name}]`)?.getAttribute("maxlength")).toBe(
        String(CRITERIA_TEXT_MAX),
      );
    }
  });

  it("offers the modes of the form, and the expertise areas that are not retired", async () => {
    const page = await shown();
    const options = (name: string) =>
      [...page.querySelectorAll(`select[name=${name}] option`)].map((one) => one.textContent);
    expect(options("mode")).toEqual([
      searchCopy.filters.mode.all,
      "In person",
      "Remote",
      "Combined",
    ]);
    expect(options("expertise")).toEqual([searchCopy.filters.expertise.all, "Health"]);
  });

  it("leaves the expertise filter out where no area is offered", async () => {
    services.forms.form.mockResolvedValue(currentForm("placement"));
    const page = await shown();
    expect(page.querySelector("select[name=expertise]")).toBeNull();
  });

  it("says how many were found, and draws each as a card that leads to its page", async () => {
    const page = await shown();
    expect(page.querySelector("[role=status]")?.textContent).toBe("1 placement found");
    expect(texts(page, "h1")).toEqual([searchCopy.title]);
    expect(texts(page, "li h2")).toEqual(["Records and training"]);
    const card = page.querySelector("section li")!;
    expect(card.textContent).toContain("PLC-007 · Made-up Trust");
    expect(card.textContent).toContain("Made-up town");
    expect(card.textContent).toContain("Remote");
    expect(card.textContent).toContain("A made-up summary.");
    expect(card.textContent).toContain(`${placementsCopy.card.commitment}: Six weeks`);
    expect(card.querySelector("a")?.getAttribute("href")).toBe("/placements/records-7");
    expect(card.querySelector("a")?.getAttribute("aria-label")).toBe(
      `${placementsCopy.card.view}: Records and training`,
    );
  });

  it("names a host with no name by what it is, and draws no chip or commitment unsaid", async () => {
    services.placements.discover.search.mockResolvedValue(
      found({ items: [{ number: 7, slug: "bare-7", answers: { title: "Bare" } }] }),
    );
    const card = (await shown()).querySelector("section li")!;
    expect(card.textContent).toContain(`PLC-007 · ${hostCopy.unnamed}`);
    expect(card.querySelectorAll("p")).toHaveLength(1);
  });

  it("offers each card's saving to the one asking, and none where there is none", async () => {
    expect((await shown()).querySelector("section li form")).toBeNull();
    services.placements.discover.search.mockResolvedValue(
      found({ total: 2, items: [LISTED, { ...LISTED, slug: "b-8", number: 8 }] }),
    );
    saving.savingFor.mockResolvedValue({ as: "volunteer", saved: new Set(["b-8"]) });
    const cards = [...(await shown()).querySelectorAll("section li")];
    expect(saving.savingFor).toHaveBeenLastCalledWith(["records-7", "b-8"]);
    expect(cards.map((card) => card.querySelector("button")?.textContent)).toEqual([
      savedCopy.save,
      savedCopy.remove,
    ]);
  });

  it("counts many in the plural", async () => {
    services.placements.discover.search.mockResolvedValue(
      found({ total: 2, items: [LISTED, { ...LISTED, slug: "b-8", number: 8 }] }),
    );
    expect((await shown()).querySelector("[role=status]")?.textContent).toBe("2 placements found");
  });

  it("says what narrows the search, each with the search without it", async () => {
    const page = await shown({ q: "records", mode: "remote", page: "2" });
    const chips = [...page.querySelectorAll(`ul[aria-label="${searchCopy.filters.applied}"] a`)];
    expect(chips.map((one) => [one.textContent, one.getAttribute("href")])).toEqual([
      [`“records”×`, "/placements?mode=remote"],
      [`Remote×`, "/placements?q=records"],
    ]);
  });

  it("shows no such list when nothing narrows the search", async () => {
    const page = await shown();
    expect(page.textContent).not.toContain(searchCopy.filters.applied);
  });

  it("says nothing matches when filters find none", async () => {
    services.placements.discover.search.mockResolvedValue(found({ items: [], total: 0 }));
    const page = await shown({ q: "zebra" });
    expect(page.querySelector("[role=status]")?.textContent).toBe("0 placements found");
    expect(page.textContent).toContain(searchCopy.none.title);
    expect(page.textContent).not.toContain(searchCopy.empty.title);
    // The way back is the form's own, just above: it is not said twice.
    expect(page.querySelectorAll("section a")).toHaveLength(0);
    expect(hrefs(page, "form a")).toEqual(["/placements"]);
    expect(page.querySelector("section li")).toBeNull();
  });

  it("says none are open yet, and not that filters found none, when nothing was asked", async () => {
    services.placements.discover.search.mockResolvedValue(found({ items: [], total: 0 }));
    const page = await shown();
    expect(page.textContent).toContain(searchCopy.empty.title);
    expect(page.textContent).not.toContain(searchCopy.none.title);
  });

  it("leads to the other pages, keeping what was asked, and none where there is one page", async () => {
    expect((await shown()).querySelector("nav")).toBeNull();
    services.placements.discover.search.mockResolvedValue(found({ page: 2, pages: 3, total: 41 }));
    const page = await shown({ q: "records", page: "2" });
    expect(hrefs(page, "nav a")).toEqual(["/placements?q=records", "/placements?q=records&page=3"]);
    expect(page.querySelector("nav [aria-current=page]")?.textContent).toBe("Page 2 of 3");
  });
});
