// @vitest-environment happy-dom
// The button that sends a placement, and what it says when it was refused.
import { describe, expect, it, vi } from "vitest";
import { placementsCopy } from "@/features/placements/copy";
import { SubmitPlacement } from "@/features/placements/submit-form";
import type { SubmitAction } from "@/features/placements/submit-state";
import { click, render, texts } from "../site/render";

const { preview } = placementsCopy;
const draw = (action: SubmitAction, incomplete = false) =>
  render(
    <SubmitPlacement
      action={action}
      recordVersion={4}
      incomplete={incomplete}
      sendingLabel="Sending"
    />,
  );

describe("the button that sends a placement", () => {
  it("sends the version it was shown, and says nothing before it is sent", async () => {
    const action = vi.fn(async () => ({}));
    const page = await draw(action);
    expect(page.querySelector<HTMLInputElement>('input[name="tk.record_version"]')?.value).toBe(
      "4",
    );
    expect(page.querySelector("[role=alert]")).toBeNull();
    await click(page.querySelector("button")!);
    expect(action).toHaveBeenCalledOnce();
    expect(((action.mock.calls[0] as unknown[])[1] as FormData).get("tk.record_version")).toBe("4");
  });

  it.each(["incomplete", "stale"] as const)("says why it was not sent: %s", async (problem) => {
    const page = await draw(async () => ({ problem }));
    await click(page.querySelector("button")!);
    expect(texts(page, "[role=alert]")).toEqual([preview.problems[problem]]);
  });

  it("is held back while answers are missing", async () => {
    const page = await draw(
      vi.fn(async () => ({})),
      true,
    );
    expect(page.querySelector("button")?.disabled).toBe(true);
  });
});
