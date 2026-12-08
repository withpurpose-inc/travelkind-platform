// @vitest-environment happy-dom
// Whether a form holds something unsaved, and the warning before it is dropped.
import { act } from "react";
import { describe, expect, it } from "vitest";
import { useUnsaved } from "@/ui/form/use-unsaved";
import { put, render, unmountAll } from "../site/render";

type Answer = Readonly<{ kept: boolean }>;
const FIRST: Answer = { kept: true };

function Boxes({ answer }: Readonly<{ answer: Answer }>) {
  const { unsaved, onChange } = useUnsaved(answer, answer.kept);
  return (
    <form onChange={onChange} data-unsaved={unsaved || undefined}>
      <input type="hidden" name="control" defaultValue="1" />
      <input name="line" defaultValue="saved" />
      <textarea name="story" defaultValue="saved" />
      <input type="checkbox" name="agreed" defaultChecked />
      <input type="radio" name="pick" value="a" />
      <select name="mode" defaultValue="b">
        <option value="a">a</option>
        <option value="b">b</option>
      </select>
      <select name="open">
        <option value="">none</option>
        <option value="x">x</option>
      </select>
      {/* Holds nothing typed. */}
      <button type="button">Save</button>
    </form>
  );
}

const box = <Element extends HTMLElement>(page: ParentNode, name: string) =>
  page.querySelector(`[name="${name}"]`) as Element;

const press = (element: HTMLElement) => act(async () => element.click());

const marked = (page: ParentNode) => page.querySelector("form")!.hasAttribute("data-unsaved");
// Whether the browser is asked to warn before the page goes.
const warns = () => {
  const leaving = new Event("beforeunload", { cancelable: true });
  window.dispatchEvent(leaving);
  return leaving.defaultPrevented;
};

describe("a form as it was drawn", () => {
  it("has nothing unsaved, and gives no warning", async () => {
    const page = await render(<Boxes answer={FIRST} />);
    expect(marked(page)).toBe(false);
    expect(warns()).toBe(false);
  });
});

describe("a form that was changed", () => {
  it.each([
    ["a line", "line", "typed", "saved"],
    ["several lines", "story", "typed", "saved"],
    ["a choice with an answer drawn", "mode", "a", "b"],
    ["a choice with none drawn", "open", "x", ""],
  ])("is unsaved after %s, and not once put back", async (_, name, value, was) => {
    const page = await render(<Boxes answer={FIRST} />);
    await put(box(page, name), value);
    expect(marked(page)).toBe(true);
    expect(warns()).toBe(true);
    await put(box(page, name), was);
    expect(marked(page)).toBe(false);
    expect(warns()).toBe(false);
  });

  it("is unsaved after a box is unticked, and not once ticked again", async () => {
    const page = await render(<Boxes answer={FIRST} />);
    await press(box(page, "agreed"));
    expect(marked(page)).toBe(true);
    await press(box(page, "agreed"));
    expect(marked(page)).toBe(false);
  });

  it("is unsaved after one of several is picked", async () => {
    const page = await render(<Boxes answer={FIRST} />);
    await press(box(page, "pick"));
    expect(marked(page)).toBe(true);
  });

  it("stops warning once its page is gone", async () => {
    const page = await render(<Boxes answer={FIRST} />);
    await put(box(page, "line"), "typed");
    await unmountAll();
    expect(warns()).toBe(false);
  });
});
