// @vitest-environment happy-dom
// The Host's form and review, worded as Admin has set them.
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Organisation from "@/app/host/organisation/page";
import ReviewOrganisation from "@/app/host/organisation/review/page";
import { organisationCopy } from "@/features/host/copy";
import { render, texts } from "../site/render";

const services = vi.hoisted(() => ({ own: vi.fn(), wording: vi.fn() }));
vi.mock("@/server/guard", async () => (await import("../host-guard")).hostGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({
    organisations: { own: services.own },
    wording: { form: services.wording },
  }),
}));
vi.mock("@/app/host/organisation/actions", () => ({ saveOrganisationSection: vi.fn() }));

const form = currentForm("organisation_details");
// The form with the wording of one field and one section replaced.
const reworded = {
  ...form,
  sections: form.sections.map((section, at) => ({
    ...section,
    wording: at === 0 ? { ...section.wording, label: "Reworded section" } : section.wording,
    fields: section.fields.map((field, index) =>
      at === 0 && index === 0
        ? {
            ...field,
            wording: {
              label: "Reworded label",
              prompt: "Reworded question",
              guidance: "Reworded help",
            },
          }
        : field,
    ),
  })),
};

const found = (details: object = {}) =>
  services.own.mockResolvedValue({
    outcome: "found",
    organisation: {
      id: "o1",
      version: 4,
      status: "draft",
      details,
      detailsFormVersion: 1,
      memberIds: [],
    },
  });

beforeEach(() => {
  vi.resetAllMocks();
  services.wording.mockResolvedValue(form);
});

describe("the organisation form", () => {
  it("has the wording Admin set: the section's, the question, and the help the box points to", async () => {
    services.wording.mockResolvedValue(reworded);
    found();
    const page = await render(await Organisation());
    expect(texts(page, "summary span:first-child")[0]).toBe(
      organisationCopy.section(1, "Reworded section"),
    );
    const [first] = page.querySelectorAll("details");
    const box = first.querySelector("input:not([type=hidden]), textarea");
    expect(first.querySelector(`label[for="${box?.id}"]`)?.textContent).toContain(
      "Reworded question",
    );
    const help = first.querySelector(`#${box?.id}-hint`);
    expect(help?.textContent).toBe("Reworded help");
    expect(box?.getAttribute("aria-describedby")).toBe(help?.id);
  });

  it("shows no help where the wording has none, and the box points to nothing", async () => {
    found();
    const page = await render(await Organisation());
    const plain = [...page.querySelectorAll("input, textarea")].find(
      (box) => box.id === "field-website",
    );
    expect(plain?.hasAttribute("aria-describedby")).toBe(false);
    expect(page.querySelector("#field-website-hint")).toBeNull();
  });
});

describe("the review", () => {
  it("shows the label Admin set, and neither the question nor the help", async () => {
    services.wording.mockResolvedValue(reworded);
    found({ organisation_name: "Trust" });
    const page = await render(await ReviewOrganisation());
    expect(texts(page, "h2")[0]).toBe("Reworded section");
    expect(texts(page, "dt")[0]).toBe("Reworded label");
    expect(page.textContent).not.toContain("Reworded question");
    expect(page.textContent).not.toContain("Reworded help");
  });
});
