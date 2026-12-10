// @vitest-environment happy-dom
// The Host's organisation form, review and signing.
import { askedForm, currentForm, progressFor } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Organisation from "@/app/host/organisation/page";
import ReviewOrganisation from "@/app/host/organisation/review/page";
import { formsCopy } from "@/features/forms/copy";
import SignConditions from "@/app/host/organisation/sign/page";
import { conditionsCopy } from "@/features/conditions/copy";
import { hostCopy, organisationCopy } from "@/features/host/copy";
import { hrefs, render, texts, tones } from "../site/render";
import { COMPLETE, held } from "./organisation";

const services = vi.hoisted(() => ({ own: vi.fn(), toSign: vi.fn() }));
vi.mock("@/server/guard", async () => (await import("../host-guard")).hostGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({ organisations: services, wording: { form: async () => whole } }),
}));
vi.mock("@/app/host/organisation/actions", () => ({ saveOrganisationSection: vi.fn() }));
vi.mock("@/app/host/organisation/sign/actions", () => ({ signTheConditions: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("no such page");
  },
}));

const whole = currentForm("organisation_details");
// What the Host is shown: not the section that asks nothing yet (R18).
const form = askedForm(whole);
const found = (status: "draft" | "ready_to_sign" | "active", details: object = {}) =>
  services.own.mockResolvedValue({ outcome: "found", organisation: held(status, details) });

beforeEach(() => vi.resetAllMocks());

describe("the organisation form", () => {
  it("has a section for each of the form's, each with its state, the first not complete open", async () => {
    found("draft", { organisation_name: "Trust" });
    const page = await render(await Organisation());
    const sections = [...page.querySelectorAll("details")];
    expect(sections).toHaveLength(form.sections.length);
    expect(texts(page, "summary span:first-child")[0]).toBe(
      formsCopy.section(1, form.sections[0].wording.label),
    );
    expect(texts(page, "summary")[0]).toContain(
      `${formsCopy.stateLabel}: ${formsCopy.states.in_progress}`,
    );
    expect(texts(page, "summary")[1]).toContain(formsCopy.states.not_started);
    expect(tones(page).slice(0, 2)).toEqual(["progress", "neutral"]);
    expect(sections.map((one) => one.open)).toEqual(sections.map((_, at) => at === 0));
  });

  it("says how far it is and where the Host stands, beside it", async () => {
    found("draft", { organisation_name: "Trust" });
    const page = await render(await Organisation());
    const { total } = progressFor(form, {}, "signing");
    expect(page.querySelector("progress")).toMatchObject({ value: 0, max: total });
    expect(texts(page, "aside h2")).toEqual([organisationCopy.journey]);
    expect(texts(page, "aside li[aria-current=step] > span:last-child")).toEqual([
      hostCopy.journey.stages[1],
    ]);
    expect(page.querySelector("aside")?.textContent).toContain(hostCopy.journey.note);
    found("active", COMPLETE);
    const active = await render(await Organisation());
    expect(active.querySelector("progress")).toMatchObject({ value: total, max: total });
    expect(texts(active, "aside li[aria-current=step] > span:last-child")).toEqual([
      hostCopy.journey.stages[2],
    ]);
  });

  it("opens the first section that is not complete, and leads on to the review once saved", async () => {
    found("ready_to_sign", COMPLETE);
    const page = await render(await Organisation());
    expect(hrefs(page, "a")).toContain("/host/organisation/review");
    const states = texts(page, "summary");
    // Signing needs nothing of one section, which is left not started.
    const left = states.findIndex((text) => text.includes(formsCopy.states.not_started));
    expect(left).toBeGreaterThan(0);
    expect([...page.querySelectorAll("details")].map((one) => one.open)).toEqual(
      states.map((_, at) => at === left),
    );
  });

  it("draws no section that asks nothing, and opens none once the others are complete", async () => {
    const asksNothing = whole.sections.filter(({ fields }) => fields.length === 0);
    expect(asksNothing).not.toHaveLength(0);
    expect(form.sections).toHaveLength(whole.sections.length - asksNothing.length);
    found("ready_to_sign", { ...COMPLETE, has_registration: true });
    const sections = [...(await render(await Organisation())).querySelectorAll("details")];
    expect(sections).toHaveLength(form.sections.length);
    expect(sections.filter((one) => one.open)).toEqual([]);
    const summaries = texts(await render(await Organisation()), "summary");
    for (const { wording } of asksNothing) {
      expect(summaries.join()).not.toContain(wording.label);
    }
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
    expect(hrefs(page, "a")).toEqual(["/host", "/host/organisation"]);
    expect(texts(page, "h2")).toEqual(form.sections.map(({ wording }) => wording.label));
  });

  it.each([["none"], ["denied"]])("is no page when the organisation is %s", async (outcome) => {
    services.own.mockResolvedValue({ outcome });
    await expect(ReviewOrganisation()).rejects.toThrow("no such page");
  });
});

describe("the ways back", () => {
  it.each([
    ["the form", Organisation, "draft", "/host", organisationCopy.back],
    ["the review", ReviewOrganisation, "draft", "/host", organisationCopy.back],
    [
      "signing",
      SignConditions,
      "ready_to_sign",
      "/host/organisation/review",
      conditionsCopy.sign.back,
    ],
  ] as const)("of %s name where they lead, with an arrow read out to nobody", async (...given) => {
    const [, Page, status, href, name] = given;
    found(status, COMPLETE);
    const back = (await render(await Page())).querySelector(`a[href="${href}"]`)!;
    expect(back.textContent).toBe(`←${name}`);
    expect(back.querySelector("[aria-hidden=true]")?.textContent).toBe("←");
  });
});

describe("the review's way on", () => {
  it("leads to signing only when the organisation is ready to", async () => {
    found("ready_to_sign", COMPLETE);
    expect(hrefs(await render(await ReviewOrganisation()), "a")).toContain(
      "/host/organisation/sign",
    );
    found("draft", COMPLETE);
    expect(hrefs(await render(await ReviewOrganisation()), "a")).not.toContain(
      "/host/organisation/sign",
    );
  });
});

describe("the page that signs", () => {
  const version = { id: "c9", label: "2030 v1", body: "First <b>words</b>.\n\nSecond words." };

  it("shows the current version as text, and a form that names it", async () => {
    found("ready_to_sign", COMPLETE);
    services.toSign.mockResolvedValue(version);
    const page = await render(await SignConditions());
    expect(texts(page, "h1")).toEqual([conditionsCopy.sign.title]);
    expect(page.textContent).toContain("First <b>words</b>.");
    expect(page.querySelector("b")).toBeNull();
    expect(texts(page, "h2")).toEqual([`${conditionsCopy.sign.version}: 2030 v1`]);
    expect(texts(page, "p.whitespace-pre-wrap")).toEqual(["First <b>words</b>.", "Second words."]);
    expect(page.querySelector<HTMLInputElement>('input[name="version"]')?.value).toBe("c9");
    expect(page.querySelector('input[name="signatory"]')).not.toBeNull();
    expect(page.querySelector('input[name="acknowledged"]')).not.toBeNull();
  });

  it("says there is nothing to sign when there are no conditions", async () => {
    found("ready_to_sign", COMPLETE);
    services.toSign.mockResolvedValue(undefined);
    const page = await render(await SignConditions());
    expect(page.textContent).toContain(conditionsCopy.sign.none);
    expect(page.querySelector("form")).toBeNull();
  });

  it.each(["draft", "active"] as const)(
    "is no page for an organisation that is %s",
    async (status) => {
      found(status, COMPLETE);
      await expect(SignConditions()).rejects.toThrow("no such page");
    },
  );

  it("is no page without an organisation", async () => {
    services.own.mockResolvedValue({ outcome: "none" });
    await expect(SignConditions()).rejects.toThrow("no such page");
  });
});
