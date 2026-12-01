// @vitest-environment happy-dom
// What a page was left with is gone when it is shown again.
import { Activity, useState } from "react";
import { describe, expect, it } from "vitest";
import { FreshOnReturn } from "@/ui/fresh-on-return";
import { click, render } from "../site/render";

// Keeps a page as Next.js does: hidden once left, in the document still.
function Kept() {
  const [shown, setShown] = useState(true);
  const [renders, setRenders] = useState(0);
  return (
    <>
      <button id="leave-or-return" onClick={() => setShown((was) => !was)} />
      <button id="render-again" onClick={() => setRenders((last) => last + 1)} />
      <Activity mode={shown ? "visible" : "hidden"}>
        <FreshOnReturn>
          <input data-renders={renders} />
        </FreshOnReturn>
      </Activity>
    </>
  );
}

async function opened() {
  const page = await render(<Kept />);
  const press = (id: string) => click(page.querySelector(`#${id}`)!);
  const field = () => page.querySelector("input")!;
  field().value = "typed";
  return { press, field };
}

describe("a page that was left", () => {
  it("is as new when shown again", async () => {
    const { press, field } = await opened();
    await press("leave-or-return");
    await press("leave-or-return");
    expect(field().value).toBe("");
  });

  it("keeps what it holds while it is shown", async () => {
    const { press, field } = await opened();
    await press("render-again");
    expect(field().dataset.renders).toBe("1");
    expect(field().value).toBe("typed");
  });
});
