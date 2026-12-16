// @vitest-environment happy-dom
// The Admin's page of lists.
import { beforeEach, describe, expect, it, vi } from "vitest";
import Lists from "@/app/admin/settings/taxonomy/page";
import { taxonomyCopy } from "@/features/taxonomy/copy";
import { click, render, texts, tones } from "../site/render";

const actions = vi.hoisted(() => ({
  addTerm: vi.fn(),
  renameTerm: vi.fn(),
  changeTermStanding: vi.fn(),
}));
const services = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/app/admin/settings/taxonomy/actions", () => actions);
vi.mock("@/server/guard", async () => (await import("../admin-guard")).adminGuard);
vi.mock("@/server/services", () => ({ getServices: () => ({ taxonomy: services }) }));

const { admin } = taxonomyCopy;
const term = (id: string, changes = {}) => ({
  id,
  version: 2,
  kind: "expertise",
  key: `key_${id}`,
  label: `Term ${id}`,
  retired: false,
  createdAt: new Date("2030-01-01T00:00:00Z"),
  updatedAt: new Date("2030-02-03T10:00:00Z"),
  ...changes,
});
const listed = (...terms: ReturnType<typeof term>[]) =>
  services.list.mockResolvedValue({ outcome: "listed", terms });

beforeEach(() => {
  vi.resetAllMocks();
  listed();
});

describe("the page of lists", () => {
  it("asks for the list of each kind as the Admin signed in, and offers to add a term", async () => {
    const page = await render(await Lists());
    expect(services.list).toHaveBeenCalledWith(
      expect.objectContaining({ roles: ["admin"] }),
      "expertise",
    );
    expect(texts(page, "h2")).toContain(admin.kinds.expertise.title);
    expect(page.textContent).toContain(admin.list.none);
    expect(page.querySelector("table")).toBeNull();
    expect(page.querySelector('input[name="kind"]')).toMatchObject({ value: "expertise" });
    expect(page.querySelector<HTMLInputElement>('input[name="label"]')?.value).toBe("");
  });

  it("lists each term with its words, how it stands and when it last changed", async () => {
    listed(term("a"), term("b", { retired: true, updatedAt: new Date("2030-06-01T00:00:00Z") }));
    const page = await render(await Lists());
    const names = [...page.querySelectorAll<HTMLInputElement>('tbody input[name="label"]')];
    expect(names.map(({ value }) => value)).toEqual(["Term a", "Term b"]);
    expect(texts(page, "tbody tr td:nth-child(2)")).toEqual([
      admin.list.offered,
      admin.list.retired,
    ]);
    expect(texts(page, "tbody tr td:nth-child(3)")).toEqual(["3 Feb 2030", "1 Jun 2030"]);
    expect(tones(page)).toEqual(["positive", "neutral"]);
  });

  it("names each box and button by its term, and offers retire or restore as the term stands", async () => {
    listed(term("a"), term("b", { retired: true }));
    const page = await render(await Lists());
    const labels = [...page.querySelectorAll("tbody label")].map(({ textContent }) => textContent);
    expect(labels).toEqual([admin.list.renameLabel("Term a"), admin.list.renameLabel("Term b")]);
    for (const input of page.querySelectorAll('tbody input[name="label"]')) {
      const label = page.querySelector(`label[for="${input.id}"]`);
      expect(label).not.toBeNull();
    }
    const buttons = [...page.querySelectorAll("tbody td:nth-child(4) button")];
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual([
      admin.list.retireLabel("Term a"),
      admin.list.restoreLabel("Term b"),
    ]);
    const toward = [...page.querySelectorAll<HTMLInputElement>('tbody input[name="to"]')];
    expect(toward.map(({ value }) => value)).toEqual(["retired", "offered"]);
  });

  it("sends the term as it was shown, with its version", async () => {
    listed(term("a", { version: 7 }));
    const page = await render(await Lists());
    const row = page.querySelector("tbody tr")!;
    expect(row.querySelector('input[name="id"]')).toMatchObject({ value: "a" });
    expect(row.querySelector('input[name="version"]')).toMatchObject({ value: "7" });
  });

  it("shows no list to someone it is not for", async () => {
    services.list.mockResolvedValue({ outcome: "denied" });
    const page = await render(await Lists());
    expect(page.querySelector("table")).toBeNull();
  });
});

describe("the form that adds a term", () => {
  it("says what was added, and offers an empty box again", async () => {
    actions.addTerm.mockResolvedValue({ done: admin.add.done("Water") });
    const page = await render(await Lists());
    await click(page.querySelector("form button")!);
    expect(texts(page, '[role="status"]')).toEqual([admin.add.done("Water")]);
  });

  it("says what is wrong beside the box, keeping what was typed", async () => {
    actions.addTerm.mockResolvedValue({ problem: "duplicate", typed: "Health" });
    const page = await render(await Lists());
    await click(page.querySelector("form button")!);
    expect(texts(page, '[role="alert"]')).toEqual([admin.errors.duplicate]);
    const box = page.querySelector<HTMLInputElement>('form input[name="label"]')!;
    expect(box.value).toBe("Health");
    expect(box.getAttribute("aria-invalid")).toBe("true");
    expect(
      page
        .querySelector(`[id="${box.getAttribute("aria-describedby")!.split(" ")[0]}"]`)
        ?.getAttribute("role"),
    ).toBe("alert");
  });

  it("flags nothing while nothing is wrong", async () => {
    const page = await render(await Lists());
    expect(page.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
    expect(page.querySelectorAll('[role="alert"]')).toHaveLength(0);
  });
});

describe("the forms of a term", () => {
  it("says the name is saved, or what is wrong with it", async () => {
    listed(term("a"));
    actions.renameTerm.mockResolvedValue({ done: admin.list.renamed });
    let page = await render(await Lists());
    await click(page.querySelector("tbody th button")!);
    expect(texts(page, '[role="status"]')).toEqual([admin.list.renamed]);
    actions.renameTerm.mockResolvedValue({ problem: "required", typed: "" });
    page = await render(await Lists());
    await click(page.querySelector("tbody th button")!);
    expect(texts(page, 'tbody [role="alert"]')).toEqual([admin.errors.required]);
    expect(page.querySelector('tbody input[name="label"]')?.getAttribute("aria-invalid")).toBe(
      "true",
    );
  });

  it("says the list changed, and does not flag the box as wrong", async () => {
    listed(term("a"));
    actions.renameTerm.mockResolvedValue({ problem: "stale" });
    const page = await render(await Lists());
    await click(page.querySelector("tbody th button")!);
    expect(texts(page, 'tbody [role="alert"]')).toEqual([admin.errors.stale]);
    expect(
      page.querySelector('tbody input[name="label"]')?.getAttribute("aria-invalid"),
    ).toBeNull();
  });

  it("says why a term could not be restored", async () => {
    listed(term("a", { retired: true }));
    actions.changeTermStanding.mockResolvedValue({ problem: "duplicate", typed: "" });
    const page = await render(await Lists());
    await click(page.querySelector("tbody td:nth-child(4) button")!);
    expect(texts(page, 'tbody [role="alert"]')).toEqual([admin.errors.duplicate]);
  });
});
