// @vitest-environment happy-dom
// Admin's read-only views of the organisations and the messages.
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Notifications from "@/app/admin/notifications/page";
import OrganisationDetail from "@/app/admin/organisations/[id]/page";
import Organisations from "@/app/admin/organisations/page";
import { directoryCopy } from "@/features/directory/copy";
import { recordCopy } from "@/features/organisation/copy";
import { hrefs, panelOf, render, texts, tones } from "../site/render";

const services = vi.hoisted(() => ({ list: vi.fn(), detail: vi.fn(), log: vi.fn() }));
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({
    directory: {
      organisations: { list: services.list, detail: services.detail },
      notifications: services.log,
    },
  }),
}));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
}));

const { organisations: words, detail, notifications: log } = directoryCopy;
const form = currentForm("organisation_details");
const asked = (query: Record<string, string> = {}) => ({
  searchParams: Promise.resolve(query),
  params: Promise.resolve({ id: "o1" }),
});
const org = (id: string, status: "draft" | "ready_to_sign" | "active", details = {}) => ({
  id,
  status,
  details,
  version: 1,
  detailsFormVersion: 1,
  memberIds: [],
});

beforeEach(() => vi.resetAllMocks());

describe("the directory of organisations", () => {
  it("lists each with its name, country and status, linked to its own page", async () => {
    services.list.mockResolvedValue({
      items: [
        org("o1", "active", {
          organisation_name: "Trust <b>One</b>",
          country_or_region: "Elsewhere",
        }),
        org("o2", "draft"),
      ],
      page: 1,
      hasMore: false,
    });
    const page = await render(await Organisations(asked() as never));
    expect(texts(page, "tbody th")).toEqual(["Trust <b>One</b>", words.unnamed]);
    expect(page.querySelector("tbody b")).toBeNull();
    expect(tones(page)).toEqual(["positive", "neutral"]);
    expect(texts(page, "tbody td")).toEqual([
      "Elsewhere",
      recordCopy.statuses.active,
      "—",
      recordCopy.statuses.draft,
    ]);
    expect(hrefs(page, "tbody a")).toEqual(["/admin/organisations/o1", "/admin/organisations/o2"]);
    // Names and countries are a Host's own words, which may take several lines.
    expect(texts(page, "tbody .whitespace-normal")).toEqual([
      "Trust <b>One</b>",
      "Elsewhere",
      words.unnamed,
      "—",
    ]);
    expect(page.querySelector("nav")).toBeNull();
    // A table that scrolls sideways where it is too wide.
    expect(page.querySelector("[role=region][tabindex='0']")?.getAttribute("aria-label")).toBe(
      words.title,
    );
  });

  it("says there are none, for an empty page and for one not for the person asking", async () => {
    services.list.mockResolvedValue({ items: [], page: 1, hasMore: false });
    expect((await render(await Organisations(asked() as never))).textContent).toContain(words.none);
    services.list.mockResolvedValue(undefined);
    const nothing = await render(await Organisations(asked() as never));
    expect(nothing.textContent).toContain(words.none);
    expect(nothing.querySelector("nav")).toBeNull();
  });

  it.each([
    [undefined, 1],
    ["3", 3],
    ["0", 1],
    ["abc", 1],
  ])("asks for the page the address names: %j", async (query, page) => {
    services.list.mockResolvedValue({ items: [], page, hasMore: false });
    await Organisations(asked(query ? { page: query } : {}) as never);
    expect(services.list).toHaveBeenCalledWith(expect.anything(), page);
  });

  it("leads to the next page and the previous, only where there is one", async () => {
    services.list.mockResolvedValue({ items: [org("o1", "draft")], page: 2, hasMore: true });
    const middle = await render(await Organisations(asked({ page: "2" }) as never));
    expect(hrefs(middle, "nav a")).toEqual([
      "/admin/organisations?page=1",
      "/admin/organisations?page=3",
    ]);
    expect(texts(middle, "nav [aria-current]")).toEqual([words.pager.at(2)]);
    services.list.mockResolvedValue({ items: [org("o1", "draft")], page: 1, hasMore: true });
    const first = await render(await Organisations(asked() as never));
    expect(hrefs(first, "nav a")).toEqual(["/admin/organisations?page=2"]);
    services.list.mockResolvedValue({ items: [org("o1", "draft")], page: 3, hasMore: false });
    const last = await render(await Organisations(asked({ page: "3" }) as never));
    expect(hrefs(last, "nav a")).toEqual(["/admin/organisations?page=2"]);
  });
});

describe("one organisation", () => {
  const found = (changes: object = {}) =>
    services.detail.mockResolvedValue({
      organisation: org("o1", "active", { organisation_name: "Trust", income_band: "A lot" }),
      form,
      retired: [],
      ...changes,
    });

  // The page of one with an answer to a question the form asks no longer.
  const withRetired = async () => {
    found({
      retired: [{ key: "income_band", type: "short_text", label: "Income band", answer: "A lot" }],
    });
    return render(await OrganisationDetail(asked() as never));
  };

  it("is titled with the organisation's name, or says it has none", async () => {
    found();
    expect(texts(await render(await OrganisationDetail(asked() as never)), "h1")).toEqual([
      "Trust",
    ]);
    found({ organisation: org("o1", "draft") });
    expect(texts(await render(await OrganisationDetail(asked() as never)), "h1")).toEqual([
      words.unnamed,
    ]);
  });

  it("leads back to the directory by name, with an arrow read out to nobody", async () => {
    found();
    const page = await render(await OrganisationDetail(asked() as never));
    const back = page.querySelector('a[href="/admin/organisations"]')!;
    expect(back.querySelector("[aria-hidden=true]")?.textContent).toBe("←");
    expect(back.textContent).toBe(`←${detail.back}`);
  });

  it("shows its status, each answer as the form draws it, and no way to change any", async () => {
    found();
    const page = await render(await OrganisationDetail(asked() as never));
    expect(texts(page, "header p")).toContain(
      `${recordCopy.status}: ${recordCopy.statuses.active}`,
    );
    expect(texts(page, "dd")).toContain("Trust");
    expect(texts(page, "dt")).toContain(form.sections[0].fields[0].wording.label);
    expect(page.querySelector("form")).toBeNull();
    expect(page.querySelector("button")).toBeNull();
    expect(page.querySelector("input")).toBeNull();
  });

  it("shows the answers to questions no longer asked, with the label they last had", async () => {
    const page = await withRetired();
    const retired = panelOf(page, detail.retired)!;
    expect(texts(retired, "dt")).toEqual(["Income band"]);
    expect(texts(retired, "dd")).toEqual(["A lot"]);
  });

  it("heads each part of the answers a level under the answers themselves", async () => {
    const page = await withRetired();
    expect(texts(page, "h2")).toEqual([recordCopy.agreement.title, detail.answers]);
    expect(texts(page, "h3")).toEqual([
      ...form.sections.map(({ wording }) => wording.label),
      detail.retired,
    ]);
  });

  it("shows no such heading when nothing is retired", async () => {
    found();
    const page = await render(await OrganisationDetail(asked() as never));
    expect(panelOf(page, detail.retired)).toBeUndefined();
  });

  it("shows the agreement record, or says there is none", async () => {
    found({
      agreement: {
        conditionsLabel: "2030 v1",
        signatoryName: "A. Person",
        signedAt: new Date("2030-01-02T23:30:00Z"),
      },
    });
    const signed = await render(await OrganisationDetail(asked() as never));
    expect(texts(panelOf(signed, recordCopy.agreement.title)!, "dd")).toEqual([
      "2030 v1",
      "A. Person",
      "2 Jan 2030",
    ]);
    found();
    expect((await render(await OrganisationDetail(asked() as never))).textContent).toContain(
      detail.notSigned,
    );
  });

  it("is no page for an organisation that is not there, or not for the person asking", async () => {
    services.detail.mockResolvedValue(undefined);
    await expect(OrganisationDetail(asked() as never)).rejects.toThrow("no such page");
  });
});

describe("the log of messages", () => {
  const row = (
    id: string,
    status: "queued" | "sent" | "failed" | "suppressed",
    error?: string,
  ) => ({
    id,
    eventType: `event.${id}`,
    role: "volunteer",
    purpose: "action",
    status,
    createdAt: new Date("2030-01-02T10:30:00Z"),
    error,
  });

  it("shows what became of each message, and the error where there was one", async () => {
    services.log.mockResolvedValue({
      items: [row("a", "failed", "550 refused"), row("b", "sent")],
      page: 1,
      hasMore: false,
    });
    const page = await render(await Notifications(asked() as never));
    expect(texts(page, "tbody th")).toEqual(["event.a", "event.b"]);
    expect(texts(page, "tbody tr:first-child td")).toEqual([
      "volunteer",
      log.statuses.failed,
      "2 Jan 2030, 10:30",
      "550 refused",
    ]);
    expect(texts(page, "tbody tr:last-child td")[3]).toBe("—");
    expect(tones(page)).toEqual(["negative", "positive"]);
    expect(page.querySelector("form, button, input")).toBeNull();
  });

  it("colours a message that waits, and one held back", async () => {
    services.log.mockResolvedValue({
      items: [row("a", "queued"), row("b", "suppressed")],
      page: 1,
      hasMore: false,
    });
    expect(tones(await render(await Notifications(asked() as never)))).toEqual([
      "progress",
      "neutral",
    ]);
  });

  it("says there are none, and pages like the other list", async () => {
    services.log.mockResolvedValue({ items: [], page: 1, hasMore: false });
    expect((await render(await Notifications(asked() as never))).textContent).toContain(log.none);
    services.log.mockResolvedValue({ items: [row("a", "sent")], page: 2, hasMore: true });
    const page = await render(await Notifications(asked({ page: "2" }) as never));
    expect(hrefs(page, "nav a")).toEqual([
      "/admin/notifications?page=1",
      "/admin/notifications?page=3",
    ]);
    services.log.mockResolvedValue(undefined);
    expect((await render(await Notifications(asked() as never))).textContent).toContain(log.none);
  });
});

// M1 exit (docs/07): signing is the Host's approval, and Admin has no control to give or refuse one.
describe("approval", () => {
  it("has no control on any of the pages, and no wording that offers one", async () => {
    services.list.mockResolvedValue({
      items: [org("o1", "ready_to_sign")],
      page: 1,
      hasMore: false,
    });
    services.detail.mockResolvedValue({
      organisation: org("o1", "ready_to_sign"),
      form,
      retired: [],
    });
    services.log.mockResolvedValue({ items: [], page: 1, hasMore: false });
    for (const page of [
      await render(await Organisations(asked() as never)),
      await render(await OrganisationDetail(asked() as never)),
      await render(await Notifications(asked() as never)),
    ]) {
      expect(page.querySelectorAll("form, button, input, select, textarea")).toHaveLength(0);
      expect(page.textContent).not.toMatch(/approv|reject|decline|refuse/i);
    }
  });
});
