// @vitest-environment happy-dom
// The Admin's page of Host conditions.
import { beforeEach, describe, expect, it, vi } from "vitest";
import Conditions from "@/app/admin/settings/conditions/page";
import { conditionsCopy } from "@/features/conditions/copy";
import { click, render, texts, tones } from "../site/render";

const actions = vi.hoisted(() => ({ addConditionsVersion: vi.fn(), makeVersionCurrent: vi.fn() }));
const services = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/app/admin/settings/conditions/actions", () => actions);
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({
  getServices: () => ({ organisations: { conditions: services } }),
}));

const { admin } = conditionsCopy;
const version = (id: string, isCurrent: boolean) => ({
  id,
  label: `Label ${id}`,
  body: "x",
  isCurrent,
  publishedAt: new Date("2030-01-02T10:00:00Z"),
});
const listed = (...versions: ReturnType<typeof version>[]) =>
  services.list.mockResolvedValue({ outcome: "listed", versions });

beforeEach(() => vi.resetAllMocks());

describe("the page of Host conditions", () => {
  it("says there are none yet, and offers the form", async () => {
    listed();
    const page = await render(await Conditions());
    expect(page.textContent).toContain(admin.list.none);
    expect(page.querySelector("table")).toBeNull();
    expect(page.querySelector('input[name="label"]')).not.toBeNull();
    expect(page.querySelector('textarea[name="body"]')).not.toBeNull();
    expect(page.querySelector('input[name="current"]')).toMatchObject({ type: "checkbox" });
  });

  it("lists each version with how it stands, and offers to make current only one that is not", async () => {
    listed(version("b", false), version("a", true));
    const page = await render(await Conditions());
    expect(texts(page, "tbody th")).toEqual(["Label b", "Label a"]);
    // A label is an Admin's own words, of any length.
    expect(texts(page, "tbody .whitespace-normal")).toEqual(["Label b", "Label a"]);
    expect(texts(page, "tbody tr td:nth-child(3)")).toEqual([admin.list.other, admin.list.current]);
    expect(texts(page, "td:nth-child(2)")).toEqual(["2 Jan 2030", "2 Jan 2030"]);
    expect(tones(page)).toEqual(["neutral", "positive"]);
    const forms = [...page.querySelectorAll('form:has(input[name="id"])')];
    expect(forms).toHaveLength(1);
    expect(forms[0].querySelector<HTMLInputElement>('input[name="id"]')?.value).toBe("b");
    expect(forms[0].querySelector("button")?.getAttribute("aria-label")).toBe(
      admin.list.choosing("Label b"),
    );
  });

  it("sends the ID to make a version current", async () => {
    listed(version("b", false));
    const page = await render(await Conditions());
    await click(page.querySelector('form:has(input[name="id"]) button')!);
    expect(Object.fromEntries(actions.makeVersionCurrent.mock.calls[0][0])).toEqual({ id: "b" });
  });

  it("shows nothing when it is not for the person asking", async () => {
    services.list.mockResolvedValue({ outcome: "denied" });
    const page = await render(await Conditions());
    expect(page.querySelector("table")).toBeNull();
  });
});

describe("the form that adds a version", () => {
  const typed = async (page: ParentNode) => {
    page.querySelector<HTMLInputElement>('input[name="label"]')!.value = "L";
    await click(page.querySelector("button")!);
  };

  it("says what was added", async () => {
    listed();
    actions.addConditionsVersion.mockResolvedValue({ made: "2030 v1" });
    const page = await render(await Conditions());
    await typed(page);
    expect(texts(page, '[role="status"]')).toEqual([admin.make.done("2030 v1")]);
  });

  it("says what is wrong, keeping what was typed", async () => {
    listed();
    actions.addConditionsVersion.mockResolvedValue({ error: "invalid", label: "L", body: "" });
    const page = await render(await Conditions());
    await typed(page);
    expect(texts(page, '[role="alert"]')).toEqual([admin.errors.invalid]);
    expect(page.querySelector<HTMLInputElement>('input[name="label"]')?.value).toBe("L");
    expect(page.querySelector('input[name="label"]')?.getAttribute("aria-invalid")).toBe("true");
  });
});
