// @vitest-environment happy-dom
// How much of its limit a box holds, kept up as it is typed in.
import { describe, expect, it } from "vitest";
import { CharacterCount } from "@/ui/form/character-count";
import { put, render, texts } from "../site/render";

const say = (count: number) => `${count} of 10`;

function Pair({ value }: Readonly<{ value: string }>) {
  return (
    <>
      <input id="box" name="box" defaultValue={value} />
      <textarea id="other" name="other" defaultValue="" />
      <CharacterCount of="box" initial={value.length} say={say} />
    </>
  );
}

describe("the count of a box", () => {
  it("says how much the box was drawn with", async () => {
    const page = await render(<Pair value="four" />);
    expect(texts(page, "span")).toEqual(["4 of 10"]);
  });

  it("follows what is typed, down as well as up", async () => {
    const page = await render(<Pair value="four" />);
    await put(page.querySelector("#box")!, "seven!!");
    expect(texts(page, "span")).toEqual(["7 of 10"]);
    await put(page.querySelector("#box")!, "");
    expect(texts(page, "span")).toEqual(["0 of 10"]);
  });

  it("counts only the box it names", async () => {
    const page = await render(<Pair value="four" />);
    await put(page.querySelector("#other")!, "not counted here");
    expect(texts(page, "span")).toEqual(["4 of 10"]);
  });

  it("says what it was drawn with where the box it names is not there", async () => {
    const page = await render(<CharacterCount of="missing" initial={3} say={say} />);
    expect(texts(page, "span")).toEqual(["3 of 10"]);
  });
});
