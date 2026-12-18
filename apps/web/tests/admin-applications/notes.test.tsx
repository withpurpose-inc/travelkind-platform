// @vitest-environment happy-dom
// The box an Admin writes a support note in, and what it says once sent.
import { describe, expect, it, vi } from "vitest";
import { adminApplicationsCopy } from "@/features/admin-applications/copy";
import type { NoteAction, NoteState } from "@/features/admin-applications/note-state";
import { SupportNotes } from "@/features/admin-applications/notes";
import { formsCopy } from "@/features/forms/copy";
import { buttonWith, click, put, render, texts } from "../site/render";

const { notes: words } = adminApplicationsCopy;

const draw = async (answer: NoteState) => {
  const action = vi.fn<NoteAction>(async () => answer);
  const page = await render(<SupportNotes action={action} notes={[]} sendingLabel="Sending" />);
  const box = () => page.querySelector<HTMLTextAreaElement>("textarea")!;
  await put(box(), "Check availability.");
  await click(buttonWith(page, words.save)!);
  return { action, page, box };
};

describe("the notes", () => {
  it("are told apart as Admin's own", async () => {
    const page = await render(<SupportNotes action={vi.fn()} notes={[]} sendingLabel="Sending" />);
    const only = [...page.querySelectorAll("span")].find((span) => span.textContent === words.only);
    expect(only?.className).toContain("bg-status-attention");
  });
});

describe("adding a support note", () => {
  it("sends what was written, says it was saved and empties the box", async () => {
    const { action, page, box } = await draw({ saved: true });
    expect(action.mock.calls[0][1].get("note")).toBe("Check availability.");
    expect(page.textContent).toContain(words.saved);
    expect(box().value).toBe("");
  });

  it("says what is wrong and keeps what was typed", async () => {
    const { page, box } = await draw({ problem: "too_long", typed: "Kept." });
    expect(texts(page, "[id$=-problem]")).toEqual([formsCopy.problems.too_long]);
    expect(box().value).toBe("Kept.");
    expect(page.textContent).not.toContain(words.saved);
  });
});
