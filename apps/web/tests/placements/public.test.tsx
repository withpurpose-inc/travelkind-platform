// @vitest-environment happy-dom
// A published placement, as anyone reads it.
import { applying } from "../apply/applying-mock";
import { saving } from "../saved/saving-mock";
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import PublicPlacement, { generateMetadata } from "@/app/(public)/placements/[slug]/page";
import { applyCopy } from "@/features/apply/copy";
import { siteCopy } from "@/features/site/copy";
import { hostCopy } from "@/features/host/copy";
import { savedCopy } from "@/features/saved/copy";
import { placementsCopy } from "@/features/placements/copy";
import { SHARED_LENGTH } from "@/features/placements/share";
import { hrefs, render, texts } from "../site/render";

const services = vi.hoisted(() => ({
  placements: { published: vi.fn(), feeNote: vi.fn() },
  forms: { form: vi.fn() },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/placements/records-7",
  notFound: () => {
    throw new Error("no such page");
  },
}));
// Read once for a request, however many parts of the page ask: not here.
vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  cache: (work: object) => work,
}));

const form = currentForm("placement");
const { public: words, preview } = placementsCopy;
const params = (slug = "records-7") => ({ params: Promise.resolve({ slug }) }) as never;
const PUBLISHED = {
  number: 7,
  slug: "records-7",
  answers: {
    title: "Records and training",
    location: "Made-up town",
    short_summary: "A made-up summary.",
    host_need: "Made-up need.",
  },
  publishedAt: new Date("2030-01-03T09:00:00Z"),
  host: "Made-up Trust",
};
const PICTURES = {
  logo: {
    altText: "About logo",
    width: 20,
    height: 10,
    sources: [{ url: "https://files.test/l.png", width: 20 }],
  },
  photos: [],
};
const shown = async () => render(await PublicPlacement(params()));

beforeEach(() => {
  vi.resetAllMocks();
  services.forms.form.mockResolvedValue(form);
  services.placements.feeNote.mockResolvedValue("Made-up fee words.");
  services.placements.published.mockResolvedValue(PUBLISHED);
});

describe("the public page of a placement", () => {
  it("shows the images it was approved with", async () => {
    services.placements.published.mockResolvedValue({ ...PUBLISHED, pictures: PICTURES });
    const page = await shown();
    expect(page.querySelector("img")?.getAttribute("src")).toBe("https://files.test/l.png");
    expect(page.querySelector("img")?.alt).toBe("About logo");
  });

  it("lets the one asking save it from the fee panel, where they can", async () => {
    saving.savingFor.mockResolvedValue({ as: "visitor" });
    const visitor = await shown();
    expect(saving.savingFor).toHaveBeenCalledWith(["records-7"]);
    expect(hrefs(visitor, "aside a")).toEqual(["/sign-up?next=%2Fplacements%2Frecords-7"]);
    saving.savingFor.mockResolvedValue({ as: "volunteer", saved: new Set() });
    expect((await shown()).querySelector("aside form button")?.textContent).toBe(savedCopy.save);
    saving.savingFor.mockResolvedValue(undefined);
    const other = await shown();
    expect(other.querySelector("aside")?.textContent).not.toContain(savedCopy.save);
    expect(other.querySelectorAll("aside button, aside a")).toHaveLength(0);
  });

  it("asks for the address's placement, by the form that says what is public", async () => {
    await shown();
    expect(services.placements.published).toHaveBeenCalledWith("records-7", form);
  });

  it("opens with what and where it is, with its reference and host, and when it was published", async () => {
    const page = await shown();
    expect(texts(page, "h1")).toEqual(["Records and training"]);
    expect(page.querySelector("header")?.textContent).toContain("PLC-007 · Made-up Trust");
    expect(page.querySelector("header")?.textContent).toContain("Made-up town");
    expect(page.textContent).toContain("A made-up summary.");
    expect(page.textContent).toContain(`${words.published} · 3 Jan 2030`);
    expect(page.querySelector("time")?.getAttribute("datetime")).toBe("2030-01-03T09:00:00.000Z");
    expect(page.textContent).toContain("Made-up need.");
  });

  it("is only what a volunteer reads: no review wording, no way to edit or decide", async () => {
    const page = await shown();
    expect(page.querySelector("form, textarea")).toBeNull();
    expect(page.textContent).not.toContain(placementsCopy.preview.edit);
    expect(page.textContent).not.toContain(placementsCopy.preview.intro);
    expect(texts(page, "main section h2, section h2")).toContain(preview.fee);
    // Guidance is for the one filling the form in.
    for (const { wording } of form.sections) {
      if (wording.guidance) expect(page.textContent).not.toContain(wording.guidance);
    }
  });

  it("says how applying works, and sends a visitor to sign up on the way to apply", async () => {
    applying.applyingFor.mockResolvedValue({ as: "visitor" });
    const page = await shown();
    expect(applying.applyingFor).toHaveBeenCalledWith("records-7");
    expect(page.textContent).toContain("Made-up fee words.");
    expect(hrefs(page, "aside a")).toEqual(["/sign-up?next=%2Fplacements%2Frecords-7%2Fapply"]);
    expect(texts(page, "aside a")).toEqual([applyCopy.control.apply]);
  });

  it.each([
    [undefined, applyCopy.control.apply],
    ["draft", applyCopy.control.resume],
    ["submitted", applyCopy.control.view],
    ["selected", applyCopy.control.view],
  ])("leads a Volunteer on from where they are: %s", async (status, words) => {
    applying.applyingFor.mockResolvedValue({ as: "volunteer", status });
    const page = await shown();
    expect(hrefs(page, "aside a")).toEqual(["/placements/records-7/apply"]);
    expect(texts(page, "aside a")).toEqual([words]);
  });

  it("leads back to the search", async () => {
    const page = await shown();
    expect(hrefs(page, "a").filter((href) => href === "/placements")).toHaveLength(1);
    expect(page.textContent).toContain(words.back);
  });

  it("names a host with no name by what it is, and shows no date it has not", async () => {
    services.placements.published.mockResolvedValue({
      ...PUBLISHED,
      host: undefined,
      publishedAt: undefined,
    });
    const page = await shown();
    expect(page.querySelector("header")?.textContent).toContain(hostCopy.unnamed);
    expect(page.querySelector("time")).toBeNull();
  });

  it("is no page for an address that names none published", async () => {
    services.placements.published.mockResolvedValue(undefined);
    await expect(shown()).rejects.toThrow("no such page");
    expect(services.placements.feeNote).not.toHaveBeenCalled();
  });
});

describe("what the page says of itself", () => {
  it("is titled and described by its public answers, for sharing too", async () => {
    await expect(generateMetadata(params())).resolves.toEqual({
      title: "Records and training",
      description: "A made-up summary.",
      openGraph: {
        title: "Records and training",
        description: "A made-up summary.",
        type: "website",
      },
    });
  });

  it("cuts a long summary at the length a preview holds, with an ellipsis", async () => {
    const long = `${"word ".repeat(60)}end`;
    services.placements.published.mockResolvedValue({
      ...PUBLISHED,
      answers: { ...PUBLISHED.answers, short_summary: long },
    });
    const { description } = (await generateMetadata(params())) as { description: string };
    expect(description).toHaveLength(SHARED_LENGTH);
    expect(description.endsWith("…")).toBe(true);
    expect(long.startsWith(description.slice(0, -1))).toBe(true);
  });

  it("keeps a summary of exactly the length whole, and says a stock line where there is none", async () => {
    const exact = "x".repeat(SHARED_LENGTH);
    services.placements.published.mockResolvedValue({
      ...PUBLISHED,
      answers: { title: "T", short_summary: exact },
    });
    expect(((await generateMetadata(params())) as { description: string }).description).toBe(exact);
    services.placements.published.mockResolvedValue({ ...PUBLISHED, answers: { title: "T" } });
    expect(((await generateMetadata(params())) as { description: string }).description).toBe(
      words.shared,
    );
  });

  it("says there is no page for what is not published, and tells nothing of it", async () => {
    services.placements.published.mockResolvedValue(undefined);
    await expect(generateMetadata(params())).resolves.toEqual({
      title: siteCopy.placeholders.notFound.title,
    });
  });
});
