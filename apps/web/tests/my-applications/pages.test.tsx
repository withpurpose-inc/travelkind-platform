// @vitest-environment happy-dom
// A Volunteer's own applications: the list, and one of them as it stands.
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ApplicationPage from "@/app/volunteer/applications/[id]/page";
import ApplicationsPage from "@/app/volunteer/applications/page";
import { myApplicationsCopy as copy } from "@/features/my-applications/copy";
import { formatDay } from "@/ui/day";
import { hrefs, panelOf, render, texts, tones } from "../site/render";
import { listed, myApplication, OFFER } from "./applications";

const services = vi.hoisted(() => ({
  applications: { read: { mine: vi.fn(), myApplications: vi.fn(), countMine: vi.fn() } },
  placements: { bookmarks: { count: vi.fn() } },
  forms: { form: vi.fn() },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("@/server/guard", () => ({
  requireRole: vi.fn(async () => ({ userId: "volunteer" })),
  hasRole: vi.fn(),
}));
vi.mock("@/app/volunteer/applications/actions", () => ({ answerApplication: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/volunteer/applications",
  redirect: (to: string) => {
    throw new Error(`redirected to ${to}`);
  },
  notFound: () => {
    throw new Error("no such page");
  },
}));

const { mine, myApplications, countMine } = services.applications.read;
const list = (items: object[] = [], page = 1, hasMore = false) => ({ items, page, hasMore });
const all = async (query: Record<string, string> = {}) =>
  render(await ApplicationsPage({ searchParams: Promise.resolve(query) } as never));
const one = async () =>
  render(await ApplicationPage({ params: Promise.resolve({ id: "a1" }) } as never));
const stages = (page: ParentNode) => [
  ...page.querySelectorAll(`nav[aria-label="${copy.stages.label}"] li`),
];

beforeEach(() => {
  vi.resetAllMocks();
  services.placements.bookmarks.count.mockResolvedValue(1);
  countMine.mockResolvedValue({ submitted: 1, selected: 1 });
  myApplications.mockResolvedValue(list());
  mine.mockResolvedValue(myApplication());
  services.forms.form.mockResolvedValue(currentForm("application"));
});

describe("the list of their applications", () => {
  it("says there are none", async () => {
    countMine.mockResolvedValue({});
    const page = await all();
    expect(page.textContent).toContain(copy.none);
    expect(page.querySelector('nav a[href="/volunteer/applications"]')?.textContent).toBe(
      copy.title,
    );
  });

  it("shows where each stands, counted beside the link, with the way to it", async () => {
    myApplications.mockResolvedValue(
      list([listed("selected", "a2", "Second"), listed("submitted")]),
    );
    const page = await all();
    expect(texts(page, "h2")).toEqual(["Second", "Made-up placement"]);
    expect(tones(page)).toEqual(["attention", "progress"]);
    expect(hrefs(page, "li a[href^='/volunteer/applications/']")).toEqual([
      "/volunteer/applications/a2",
      "/volunteer/applications/a1",
    ]);
    expect(page.querySelector('nav a[href="/volunteer/applications"]')?.textContent).toBe(
      `${copy.title}2`,
    );
  });

  it("leads through the pages, and back from one past the end", async () => {
    myApplications.mockResolvedValue(list([listed()], 2, true));
    const page = await all({ page: "2" });
    expect(myApplications).toHaveBeenCalledWith(expect.anything(), 2);
    expect(hrefs(page, `nav[aria-label="${copy.pager.label}"] a`)).toEqual([
      "/volunteer/applications",
      "/volunteer/applications?page=3",
    ]);
    myApplications.mockResolvedValue(list());
    await expect(all({ page: "4" })).rejects.toThrow("redirected to /volunteer/applications");
  });

  it("is no page where core refuses", async () => {
    myApplications.mockResolvedValue(undefined);
    await expect(all()).rejects.toThrow("no such page");
    countMine.mockResolvedValue(undefined);
    await expect(all()).rejects.toThrow("no such page");
  });
});

describe("one application", () => {
  it("is no page for another's, or none", async () => {
    mine.mockResolvedValue(undefined);
    await expect(one()).rejects.toThrow("no such page");
  });

  it("shows what was sent, how far it has come and what happened", async () => {
    const page = await one();
    expect(texts(page, "h1")).toEqual(["Made-up placement"]);
    expect(page.textContent).toContain("APP-005");
    expect(page.textContent).toContain("Made-up years.");
    expect(page.textContent).toContain(copy.explained.submitted);
    expect(stages(page).map((each) => each.getAttribute("aria-current"))).toEqual([
      null,
      "step",
      null,
      null,
    ]);
    expect(panelOf(page, copy.activity.title)?.textContent).toContain(copy.activity.sent);
    expect(page.querySelector('a[href="/placements/records-7"]')?.textContent).toBe(
      copy.placement.view,
    );
    expect(panelOf(page, copy.fee.title)).toBeUndefined();
    expect(panelOf(page, copy.message)).toBeUndefined();
  });

  it("puts the Host's question over the answer to it", async () => {
    const read = myApplication();
    const application = { ...read.application, answers: { placement_answer: "Made-up reason." } };
    mine.mockResolvedValue({ ...read, application, question: "Why records?" });
    const page = await one();
    expect(page.textContent).toContain("Why records?");
    expect(page.textContent).toContain("Made-up reason.");
  });

  it("puts the fee and the Host's message before one selected", async () => {
    mine.mockResolvedValue(
      myApplication("selected", {
        application: { ...myApplication("selected").application, decisionMessage: "Welcome." },
      }),
    );
    const page = await one();
    expect(panelOf(page, copy.message)?.textContent).toContain("Welcome.");
    const fee = panelOf(page, copy.fee.title)?.textContent;
    expect(fee).toContain("£125.00");
    expect(fee).toContain(copy.fee.after(14));
    expect(fee).not.toContain(copy.fee.notYet);
    expect(page.querySelector<HTMLInputElement>('input[name="feeSetting"]')?.value).toBe("f1");
    expect(texts(page, "button")).toContain(copy.answer.commit);
  });

  it.each([
    [0, copy.fee.straightAway],
    [1, "1 day after"],
  ])("says when a fee of %i days would be payable", async (daysAfterCommitment, when) => {
    mine.mockResolvedValue(myApplication("selected", { offer: { ...OFFER, daysAfterCommitment } }));
    expect((await one()).textContent).toContain(when);
  });

  it("says there is no fee to commit to, but not of a placement taken down", async () => {
    const may = { commit: false, decline: true, withdraw: true, discard: false };
    mine.mockResolvedValue(myApplication("selected", { offer: undefined, may }));
    const page = await one();
    expect(page.textContent).toContain(copy.fee.none);
    expect(texts(page, "button")).not.toContain(copy.answer.commit);

    mine.mockResolvedValue(
      myApplication("selected", { offer: undefined, may, placement: { answers: {} } }),
    );
    const gone = await one();
    expect(gone.textContent).not.toContain(copy.fee.none);
    expect(gone.textContent).toContain(copy.placement.gone);
    expect(gone.querySelector('a[href^="/placements/"]')).toBeNull();
  });

  it.each([
    [true, copy.fee.dueNow],
    [false, copy.fee.dueOn(formatDay(new Date("2030-03-01T00:00:00Z")))],
  ])("shows what was quoted to one committed, due now: %s", async (payable, due) => {
    const quote = {
      id: "q1",
      applicationId: "a1",
      feeSettingId: "f1",
      amountMinor: 9900,
      currency: "USD" as const,
      dueAt: new Date("2030-03-01T00:00:00Z"),
      createdAt: new Date("2030-02-01T00:00:00Z"),
    };
    mine.mockResolvedValue(myApplication("committed", { fee: { quote, payable } }));
    const fee = panelOf(await one(), copy.fee.title)?.textContent;
    expect(fee).toContain("$99.00");
    expect(fee).toContain(due);
    expect(fee).toContain(copy.fee.notYet);
  });

  it.each(["not_selected", "declined", "withdrawn"] as const)(
    "has no stages, fee or anything to do once it is over: %s",
    async (status) => {
      mine.mockResolvedValue(myApplication(status));
      const page = await one();
      expect(stages(page)).toEqual([]);
      expect(page.querySelector("form, button")).toBeNull();
      expect(page.textContent).toContain(copy.explained[status]);
    },
  );

  it("is written where it is applied from, while a draft's placement is there", async () => {
    mine.mockResolvedValue(myApplication("draft"));
    await expect(one()).rejects.toThrow("redirected to /placements/records-7/apply");
  });

  it("can only be thrown away once a draft's placement is taken down", async () => {
    const read = myApplication("draft");
    mine.mockResolvedValue({
      ...read,
      application: { ...read.application, submittedAt: undefined },
      placement: { answers: { title: "Gone" } },
    });
    const page = await one();
    expect(texts(page, "h1")).toEqual(["Gone"]);
    expect(texts(page, "button")).toEqual([copy.answer.discardConfirm]);
    expect(page.querySelector("aside")).toBeNull();
  });
});
