// @vitest-environment happy-dom
// The box to choose a file in, or to drop one on.
import { act } from "react";
import { describe, expect, it } from "vitest";
import { FileDrop } from "@/ui/form/file-drop";
import { render } from "../site/render";

const draw = () =>
  render(
    <form>
      <FileDrop
        name="picture"
        label="Picture"
        prompt="Choose one"
        chosen="Chosen:"
        accept="image/png"
      />
    </form>,
  );
const file = (name: string) => new File([Uint8Array.from([1])], name, { type: "image/png" });
const input = (page: HTMLElement) => page.querySelector<HTMLInputElement>('input[type="file"]')!;
const say = (page: HTMLElement) => page.querySelector("label > span:last-of-type")?.textContent;

async function choose(page: HTMLElement, ...files: File[]) {
  const list = new DataTransfer();
  files.forEach((one) => list.items.add(one));
  await act(async () => {
    input(page).files = list.files;
    input(page).dispatchEvent(new Event("change", { bubbles: true }));
  });
}

describe("the box to choose a file in", () => {
  it("is a file input with the name and the kinds asked for, labelled by the box", async () => {
    const page = await draw();
    expect(input(page).name).toBe("picture");
    expect(input(page).accept).toBe("image/png");
    expect(page.querySelector("label")?.contains(input(page))).toBe(true);
    expect(say(page)).toBe("Choose one");
  });

  it("says which file was chosen, and the first of several", async () => {
    const page = await draw();
    await choose(page, file("a.png"), file("b.png"));
    expect(say(page)).toBe("Chosen: a.png");
  });

  it("says nothing was chosen when the choice is emptied", async () => {
    const page = await draw();
    await choose(page, file("a.png"));
    await choose(page);
    expect(say(page)).toBe("Choose one");
  });

  it("takes a file dropped on it as the one chosen, and marks the box while one is over it", async () => {
    const page = await draw();
    const box = page.querySelector("label")!;
    await act(
      async () =>
        void box.dispatchEvent(new Event("dragover", { bubbles: true, cancelable: true })),
    );
    expect(box.className).toContain("border-action");
    await act(async () => void box.dispatchEvent(new Event("dragleave", { bubbles: true })));
    expect(box.className).not.toContain("border-action");
    const list = new DataTransfer();
    list.items.add(file("dropped.png"));
    const drop = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(drop, "dataTransfer", { value: { files: list.files } });
    await act(async () => void box.dispatchEvent(drop));
    expect(say(page)).toBe("Chosen: dropped.png");
    expect(input(page).files?.[0]?.name).toBe("dropped.png");
  });

  it("ignores a drop that holds no file, and keeps the file chosen before", async () => {
    const page = await draw();
    await choose(page, file("kept.png"));
    const drop = new Event("drop", { bubbles: true, cancelable: true });
    Object.defineProperty(drop, "dataTransfer", { value: { files: new DataTransfer().files } });
    await act(async () => void page.querySelector("label")!.dispatchEvent(drop));
    expect(say(page)).toBe("Chosen: kept.png");
  });

  it("has chosen nothing once its form is reset", async () => {
    const page = await draw();
    await choose(page, file("a.png"));
    await act(async () => page.querySelector("form")!.reset());
    expect(say(page)).toBe("Choose one");
  });

  it("is marked when what it takes is faulty, and points to the message", async () => {
    const page = await render(
      <FileDrop name="p" label="L" prompt="P" chosen="C" fault="why" hint="Up to 5 MB" />,
    );
    expect(input(page).getAttribute("aria-invalid")).toBe("true");
    expect(input(page).getAttribute("aria-describedby")).toContain("why");
    expect(page.textContent).toContain("Up to 5 MB");
    expect(page.querySelector("label")?.className).toContain("border-line-danger");
  });
});
