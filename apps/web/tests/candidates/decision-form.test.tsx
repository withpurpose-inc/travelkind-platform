// @vitest-environment happy-dom
// The form a Host decides by, and what it says when nothing was decided.
import { describe, expect, it, vi } from "vitest";
import { candidatesCopy } from "@/features/candidates/copy";
import { DecisionForm } from "@/features/candidates/decision-form";
import type { DecisionAction, DecisionState } from "@/features/candidates/decision-state";
import { formsCopy } from "@/features/forms/copy";
import { buttonWith, click, put, render, renderAgain, texts } from "../site/render";

const { decision } = candidatesCopy;

const draw = async (answer: DecisionState = {}, open = true) => {
  const action = vi.fn<DecisionAction>(async () => answer);
  const page = await render(
    <DecisionForm action={action} open={open} recordVersion={3} sendingLabel="Sending" />,
  );
  return { action, page };
};
const box = (page: ParentNode) => page.querySelector<HTMLTextAreaElement>("textarea")!;
const press = (page: ParentNode, words: string) => click(buttonWith(page, words)!);

describe("the candidate decision form", () => {
  it.each([
    [decision.select, "select"],
    [decision.notSelect, "notSelect"],
  ])("sends %s as its own, with the message and the version shown", async (words, intent) => {
    const { action, page } = await draw();
    await put(box(page), "Made-up message.");
    await press(page, words);
    const sent = action.mock.calls[0][1];
    expect(sent.get("tk.intent")).toBe(intent);
    expect(sent.get("message")).toBe("Made-up message.");
    expect(sent.get("tk.record_version")).toBe("3");
  });

  it("is nothing at all once there is no decision to make", async () => {
    const { page } = await draw({}, false);
    expect(page.innerHTML).toBe("");
  });

  it("says who reads the message, and that a decision stays", async () => {
    const { page } = await draw();
    expect(texts(page, "label")).toEqual([decision.message]);
    expect(page.textContent).toContain(decision.hint);
    expect(page.querySelector("[role=alert]")).toBeNull();
  });

  it("asks for the explanation that not selecting takes", async () => {
    const { page } = await draw({ problem: "required", typed: "" });
    await press(page, decision.notSelect);
    expect(texts(page, "[id$=-problem]")).toEqual([formsCopy.problems.required]);
    expect(box(page).getAttribute("aria-describedby")).toContain("problem");
  });

  it.each(["stale", "locked", "unavailable"] as const)(
    "says why nothing was saved and keeps what was typed: %s",
    async (stale) => {
      const { page } = await draw({ stale, typed: "Kept typing." });
      await press(page, decision.select);
      expect(texts(page, "[role=alert]")).toEqual([decision.stale[stale]]);
      expect(box(page).value).toBe("Kept typing.");
    },
  );

  it("still says nothing was saved once the decision is closed", async () => {
    const action = vi.fn<DecisionAction>(async () => ({ stale: "locked" }));
    const drawn = (open: boolean) => (
      <DecisionForm action={action} open={open} recordVersion={3} sendingLabel="Sending" />
    );
    const { page, redraw } = await renderAgain(drawn(true));
    await press(page, decision.select);
    await redraw(drawn(false));
    expect(texts(page, "[role=alert]")).toEqual([decision.stale.locked]);
    expect(page.querySelector("form")).toBeNull();
  });
});
