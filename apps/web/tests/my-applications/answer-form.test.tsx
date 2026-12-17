// @vitest-environment happy-dom
// The buttons a Volunteer answers by, and what is said when nothing was saved.
import { describe, expect, it, vi } from "vitest";
import { AnswerForm } from "@/features/my-applications/answer-form";
import type { AnswerAction, AnswerState } from "@/features/my-applications/answer-state";
import { myApplicationsCopy } from "@/features/my-applications/copy";
import { buttonWith, click, render, renderAgain, texts } from "../site/render";
import { MAY, NOTHING } from "./applications";

const { answer: words } = myApplicationsCopy;

const form = (action: AnswerAction, may = MAY.selected!) => (
  <AnswerForm action={action} may={may} feeSettingId="f1" recordVersion={3} />
);
const draw = async (answer: AnswerState = {}, may = MAY.selected!) => {
  const action = vi.fn<AnswerAction>(async () => answer);
  return { action, page: await render(form(action, may)) };
};

describe("the Volunteer's answer", () => {
  it.each([
    [words.commit, "commit"],
    [words.declineConfirm, "decline"],
    [words.withdrawConfirm, "withdraw"],
  ])("sends %s as its own, with the fee and version shown", async (label, intent) => {
    const { action, page } = await draw();
    await click(buttonWith(page, label)!);
    const sent = action.mock.calls[0][1];
    expect(sent.get("intent")).toBe(intent);
    expect(sent.get("feeSetting")).toBe("f1");
    expect(sent.get("tk.record_version")).toBe("3");
  });

  it("asks twice before what cannot be undone", async () => {
    const { page } = await draw();
    expect(texts(page, "summary span:first-child")).toEqual([words.decline, words.withdraw]);
    for (const label of [words.declineConfirm, words.withdrawConfirm]) {
      expect(buttonWith(page, label)!.closest("details")?.open).toBe(false);
    }
    expect(buttonWith(page, words.commit)!.closest("details")).toBeNull();
  });

  it("offers only what may be done", async () => {
    const { page } = await draw({}, MAY.draft);
    expect(texts(page, "button")).toEqual([words.discardConfirm]);
  });

  it("is nothing at all with nothing to do", async () => {
    const { page } = await draw({}, NOTHING);
    expect(page.innerHTML).toBe("");
  });

  it.each(Object.keys(words.problems) as (keyof typeof words.problems)[])(
    "says why nothing was saved: %s",
    async (problem) => {
      const { page } = await draw({ problem });
      expect(page.querySelector("[role=alert]")).toBeNull();
      await click(buttonWith(page, words.commit)!);
      expect(texts(page, "[role=alert]")).toEqual([words.problems[problem]]);
    },
  );

  it("still says so once there is nothing left to do", async () => {
    const action = vi.fn<AnswerAction>(async () => ({ problem: "locked" }));
    const { page, redraw } = await renderAgain(form(action));
    await click(buttonWith(page, words.commit)!);
    await redraw(form(action, NOTHING));
    expect(texts(page, "[role=alert]")).toEqual([words.problems.locked]);
    expect(page.querySelector("button")).toBeNull();
  });
});
