// @vitest-environment happy-dom
// The way to save one placement.
import { describe, expect, it, vi } from "vitest";
import { savedCopy } from "@/features/saved/copy";
import { SaveControl } from "@/features/saved/save-control";
import type { Saving } from "@/features/saved/saving";
import { render } from "../site/render";

vi.mock("@/features/saved/actions", () => ({
  savePlacement: "/save",
  removeSavedPlacement: "/remove",
}));

const volunteer = (...saved: string[]): Saving => ({ as: "volunteer", saved: new Set(saved) });
const shown = (saving: Saving, full?: boolean) =>
  render(<SaveControl slug="a b" of="Records" saving={saving} full={full} />);

describe("saving one placement", () => {
  it("sends a visitor to sign up and back, under a name that says which", async () => {
    const link = (await shown({ as: "visitor" })).querySelector("a")!;
    expect(link.getAttribute("href")).toBe("/sign-up?next=%2Fplacements%2Fa%2520b");
    expect(link.getAttribute("aria-label")).toBe(`${savedCopy.save}: Records`);
    expect(link.textContent).toBe(savedCopy.save);
  });

  it.each([
    [volunteer(), "/save", savedCopy.save],
    [volunteer("a b"), "/remove", savedCopy.remove],
  ])("is a form that does what is left to do: %#", async (saving, action, words) => {
    const form = (await shown(saving)).querySelector("form")!;
    expect(form.getAttribute("action")).toBe(action);
    expect(form.querySelector("input[name=slug]")?.getAttribute("value")).toBe("a b");
    expect(form.querySelector("button")?.getAttribute("aria-label")).toBe(`${words}: Records`);
    expect(form.querySelector("button")?.textContent).toBe(words);
  });

  it("says where a saved one is found, where there is room to", async () => {
    const full = await shown(volunteer("a b"), true);
    expect(full.querySelector("p a")?.getAttribute("href")).toBe("/volunteer");
    for (const page of [await shown(volunteer(), true), await shown(volunteer("a b"))]) {
      expect(page.querySelector("p")).toBeNull();
    }
  });
});
