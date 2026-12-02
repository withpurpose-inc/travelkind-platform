// @vitest-environment happy-dom
// The Host's dashboard, organisation form and review.
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import HostDashboard from "@/app/host/page";
import Organisation from "@/app/host/organisation/page";
import ReviewOrganisation from "@/app/host/organisation/review/page";
import { formsCopy } from "@/features/forms/copy";
import { hostCopy, organisationCopy } from "@/features/host/copy";
import { hrefs, render, texts } from "../site/render";

const services = vi.hoisted(() => ({ own: vi.fn() }));
vi.mock("@/server/guard", () => ({
  requireRole: async () => ({ userId: "u1", roles: ["host_member"], emailVerified: true }),
  hasRole: async () => true,
}));
vi.mock("@/server/services", () => ({ getServices: () => ({ organisations: services }) }));
vi.mock("@/app/host/organisation/actions", () => ({ saveOrganisationSection: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
}));

const form = currentForm("organisation_details");
// An answer that each type accepts.
const GOOD = {
  short_text: "Something",
  long_text: "Something longer",
  email_address: "host@example.test",
  web_address: "https://example.test",
  tick_box: true,
} as const;
const COMPLETE = Object.fromEntries(
  form.sections
    .flatMap(({ fields }) => fields)
    .filter(({ requiredFor }) => requiredFor === "signing")
    .map(({ key, type }) => [key, GOOD[type]]),
);

const found = (status: "draft" | "ready_to_sign" | "active", details: object = {}) =>
  services.own.mockResolvedValue({
    outcome: "found",
    organisation: { id: "o1", version: 4, status, details, detailsFormVersion: 1, memberIds: [] },
  });

beforeEach(() => vi.resetAllMocks());

describe("the Host dashboard", () => {
  it("says there is nothing yet, and leads to starting", async () => {
    services.own.mockResolvedValue({ outcome: "none" });
    const page = await render(await HostDashboard());
    expect(page.textContent).toContain(hostCopy.notStarted);
    expect(texts(page, "h2")).toEqual([hostCopy.actions.none.title]);
    expect(hrefs(page, "a")).toEqual(["/host/organisation"]);
    expect(page.querySelector("dl")).toBeNull();
  });

  it.each([
    ["draft", "/host/organisation"],
    ["ready_to_sign", "/host/organisation/review"],
    ["active", "/host/organisation/review"],
  ] as const)("leads on, for an organisation that is %s, to its next step", async (status, to) => {
    found(status, {
      ...COMPLETE,
      organisation_name: "Made-up Trust",
      country_or_region: "Elsewhere",
    });
    const page = await render(await HostDashboard());
    expect(page.textContent).toContain(hostCopy.statuses[status]);
    expect(texts(page, "h2")).toContain(hostCopy.actions[status].title);
    expect(hrefs(page, "a")).toEqual([to]);
    expect(texts(page, "dd")).toEqual(["Made-up Trust", "Elsewhere"]);
  });

  it("shows a dash for what is not answered yet", async () => {
    found("draft");
    expect(texts(await render(await HostDashboard()), "dd")).toEqual(["—", "—"]);
  });

  it("asks an active Host for what the form has come to require, and nobody else", async () => {
    found("active", {});
    const asked = await render(await HostDashboard());
    expect(texts(asked, "h2")).toContain(hostCopy.newlyRequired.title);
    expect(hrefs(asked, "a")).toContain("/host/organisation");
    found("active", COMPLETE);
    expect(texts(await render(await HostDashboard()), "h2")).not.toContain(
      hostCopy.newlyRequired.title,
    );
    found("draft", {});
    expect(texts(await render(await HostDashboard()), "h2")).not.toContain(
      hostCopy.newlyRequired.title,
    );
  });

  it("is no page to someone who may not have an organisation", async () => {
    services.own.mockResolvedValue({ outcome: "denied" });
    await expect(HostDashboard()).rejects.toThrow("no such page");
  });
});

describe("the organisation form", () => {
  it("has a section for each of the form's, each with its state, the first not complete open", async () => {
    found("draft", { organisation_name: "Trust" });
    const page = await render(await Organisation());
    const sections = [...page.querySelectorAll("details")];
    expect(sections).toHaveLength(form.sections.length);
    expect(texts(page, "summary span:first-child")[0]).toBe(
      organisationCopy.section(1, form.sections[0].wording.label),
    );
    expect(texts(page, "summary")[0]).toContain(formsCopy.states.in_progress);
    expect(texts(page, "summary")[1]).toContain(formsCopy.states.not_started);
    expect(sections.map((one) => one.open)).toEqual(sections.map((_, at) => at === 0));
  });

  it("opens the first section that is not complete, and leads on to the review once saved", async () => {
    found("ready_to_sign", COMPLETE);
    const page = await render(await Organisation());
    expect(hrefs(page, "a")).toContain("/host/organisation/review");
    const states = texts(page, "summary");
    expect(
      states.every(
        (text) =>
          text.includes(formsCopy.states.complete) || text.includes(formsCopy.states.not_started),
      ),
    ).toBe(true);
  });

  it("is shown before anything is saved, with no review to go to", async () => {
    services.own.mockResolvedValue({ outcome: "none" });
    const page = await render(await Organisation());
    expect(page.querySelectorAll("form")).toHaveLength(form.sections.length);
    expect(hrefs(page, "a")).toEqual(["/host"]);
    expect(page.querySelector('[name="tk.record_version"]')).toBeNull();
  });

  it("is no page to someone who may not have an organisation", async () => {
    services.own.mockResolvedValue({ outcome: "denied" });
    await expect(Organisation()).rejects.toThrow("no such page");
  });
});

describe("the review", () => {
  it("shows every answer, and leads back to the one form to change them", async () => {
    found("draft", { organisation_name: "Trust" });
    const page = await render(await ReviewOrganisation());
    expect(texts(page, "h1")).toEqual([organisationCopy.review.title]);
    expect(texts(page, "dd")[0]).toBe("Trust");
    expect(hrefs(page, "a").filter((href) => href === "/host/organisation")).toHaveLength(1);
  });

  it.each([["none"], ["denied"]])("is no page when the organisation is %s", async (outcome) => {
    services.own.mockResolvedValue({ outcome });
    await expect(ReviewOrganisation()).rejects.toThrow("no such page");
  });
});
