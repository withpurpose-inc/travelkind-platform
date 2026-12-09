// @vitest-environment happy-dom
// The form an Admin decides by, and what it says when the decision was not made.
import { describe, expect, it, vi } from "vitest";
import { reviewCopy } from "@/features/placement-review/copy";
import { DecisionForm } from "@/features/placement-review/decision-form";
import type { ReviewAction, ReviewState } from "@/features/placement-review/decision-state";
import { click, put, render, texts } from "../site/render";

const { review } = reviewCopy;

const draw = (answer: ReviewState = {}, saved = {}) => {
  const action = vi.fn<ReviewAction>(async () => answer);
  const page = render(
    <DecisionForm action={action} recordVersion={4} saved={saved} sendingLabel="Sending" />,
  );
  return { action, page };
};
const press = async (page: ParentNode, words: string) =>
  click([...page.querySelectorAll("button")].find((each) => each.textContent === words)!);

describe("the decision form", () => {
  it.each([
    [review.approve, "approve"],
    [review.requestChanges, "changes"],
    [review.saveNote, "note"],
  ])("sends %s as its own, with what was typed and the version shown", async (words, intent) => {
    const { action, page } = draw();
    const shown = await page;
    await put(shown.querySelector('textarea[name="note"]')!, "Private.");
    await put(shown.querySelector('textarea[name="message"]')!, "Public.");
    await press(shown, words);
    const sent = action.mock.calls[0][1];
    expect(sent.get("tk.intent")).toBe(intent);
    expect(sent.get("note")).toBe("Private.");
    expect(sent.get("message")).toBe("Public.");
    expect(sent.get("tk.record_version")).toBe("4");
  });

  it("tells who reads each box, and keeps the note apart", async () => {
    const page = await draw().page;
    expect(texts(page, "span.rounded-pill")).toEqual([review.noteOnly, review.messageSeen]);
    expect(page.textContent).toContain(review.noteHint);
    expect(page.textContent).toContain(review.messageHint);
    expect(page.querySelector('textarea[name="note"]')?.closest("div.bg-sunken")).not.toBeNull();
    expect(page.querySelector('textarea[name="message"]')?.closest("div.bg-sunken")).toBeNull();
  });

  it("starts with what was saved", async () => {
    const page = await draw({}, { note: "Kept.", message: "Draft." }).page;
    expect(page.querySelector<HTMLTextAreaElement>('textarea[name="note"]')?.value).toBe("Kept.");
    expect(page.querySelector<HTMLTextAreaElement>('textarea[name="message"]')?.value).toBe(
      "Draft.",
    );
  });

  it("says a note was kept", async () => {
    const { page } = draw({ saved: true });
    const shown = await page;
    expect(shown.querySelector("[role=status]")).toBeNull();
    await press(shown, review.saveNote);
    expect(texts(shown, "[role=status]")).toEqual([review.saved]);
  });

  it("says what is wrong with a box, and shows again what was typed", async () => {
    const { page } = draw({
      problems: { message: "required", note: "too_long" },
      typed: { message: "", note: "Typed." },
    });
    const shown = await page;
    await press(shown, review.requestChanges);
    expect(texts(shown, "[id$=-problem]")).toHaveLength(2);
    expect(shown.querySelector<HTMLTextAreaElement>('textarea[name="note"]')?.value).toBe("Typed.");
    expect(
      shown.querySelector('textarea[name="message"]')?.getAttribute("aria-describedby"),
    ).toContain("problem");
  });

  it("says why nothing was decided when an image to publish is gone, keeping what was typed", async () => {
    const shown = await draw({
      unpublished: "images_missing",
      typed: { message: "Kept typing.", note: "" },
    }).page;
    await press(shown, review.saveNote);
    expect(texts(shown, "[role=alert]")).toEqual([review.unpublished.images_missing]);
    expect(shown.querySelector<HTMLTextAreaElement>('textarea[name="message"]')?.value).toBe(
      "Kept typing.",
    );
  });

  it.each(["stale", "locked"] as const)(
    "says why nothing was saved when it is %s",
    async (stale) => {
      const { page } = draw({ stale, typed: { message: "Kept typing.", note: "" } });
      const shown = await page;
      await press(shown, review.saveNote);
      expect(texts(shown, "[role=alert]")).toEqual([review.stale[stale]]);
      expect(shown.querySelector<HTMLTextAreaElement>('textarea[name="message"]')?.value).toBe(
        "Kept typing.",
      );
    },
  );
});
