// @vitest-environment happy-dom
// A choice field as it is picked from, and as its answer is shown.
import { toForm } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { formsCopy } from "@/features/forms/copy";
import { FormReview } from "@/features/forms/form-review";
import { FIELD_DISPLAYS } from "@/features/forms/inputs";
import { SectionForm } from "@/features/forms/section-form";
import type { SectionFormState } from "@/features/forms/state";
import { click, render, texts } from "../site/render";

const OPTIONS = [
  { key: "near", label: "[Near]" },
  { key: "far", label: "[Far]" },
  { key: "old", label: "[Old]", retired: true },
];
const form = toForm({
  key: "application",
  version: 1,
  sections: [
    {
      key: "only",
      wording: { label: "[Only]" },
      fields: [
        {
          key: "mode",
          type: "choice",
          requiredFor: "placement_submission",
          options: OPTIONS,
          wording: { label: "[Mode]" },
        },
        {
          key: "areas",
          type: "multi_choice",
          options: OPTIONS,
          wording: { label: "[Areas]", guidance: "[Pick any]" },
        },
      ],
    },
  ],
});
const [section] = form.sections;

const action = vi.fn<(before: SectionFormState, form: FormData) => Promise<SectionFormState>>();
const show = (answers = {}) =>
  render(
    <SectionForm
      section={section}
      answers={answers}
      stage="placement_submission"
      formVersion={1}
      action={action}
      sendingLabel="[Sending]"
    />,
  );

const boxes = (page: ParentNode, name: string) => [
  ...page.querySelectorAll<HTMLInputElement>(`[name="${name}"]:not([type=hidden])`),
];
const picked = (page: ParentNode, name: string) =>
  boxes(page, name)
    .filter((box) => box.checked)
    .map((box) => box.value);

describe("a choice field in a form", () => {
  it("offers what is not retired: one of them, or as many as apply", async () => {
    const page = await show();
    expect(boxes(page, "mode").map((box) => [box.type, box.value])).toEqual([
      ["radio", "near"],
      ["radio", "far"],
    ]);
    expect(boxes(page, "areas").map((box) => box.type)).toEqual(["checkbox", "checkbox"]);
    expect(texts(page, "legend")).toEqual(["[Mode]", `[Areas] ${formsCopy.optional}`]);
    expect(texts(page, "fieldset label")).toEqual(["[Near]", "[Far]", "[Near]", "[Far]"]);
    expect(picked(page, "mode")).toEqual([]);
  });

  it("is named by its first choice, which points to the help", async () => {
    const page = await show();
    const [first] = boxes(page, "areas");
    expect(first.id).toBe("field-areas");
    expect(first.getAttribute("aria-describedby")).toBe("field-areas-hint");
    expect(texts(page, "#field-areas-hint")).toEqual(["[Pick any]"]);
  });

  it("is a named group, which says it is required where only one can be picked", async () => {
    const page = await show();
    const groups = [...page.querySelectorAll("fieldset")];
    expect(groups.map((group) => group.getAttribute("role"))).toEqual(["radiogroup", null]);
    expect(groups.map((group) => group.getAttribute("aria-required"))).toEqual(["true", null]);
    expect(
      groups.map((group) => page.querySelector(`#${group.getAttribute("aria-labelledby")}`)),
    ).toEqual(groups.map((group) => group.querySelector("legend")));
  });

  it("shows what is saved as picked, and a retired answer as nothing picked", async () => {
    const page = await show({ mode: "far", areas: ["near", "far"] });
    expect(picked(page, "mode")).toEqual(["far"]);
    expect(picked(page, "areas")).toEqual(["near", "far"]);
    expect(picked(await show({ mode: "old" }), "mode")).toEqual([]);
  });

  it("sends its name even when nothing is picked", async () => {
    action.mockResolvedValue({ saved: true });
    const page = await show();
    await click(page.querySelector("button")!);
    const form = action.mock.calls.at(-1)![1];
    expect([form.getAll("mode"), form.getAll("areas")]).toEqual([[""], [""]]);
  });

  it("keeps what was picked after a refusal, nothing included", async () => {
    action.mockResolvedValue({
      problems: { mode: "not_a_choice" },
      entries: { mode: "\nnear", areas: "" },
    });
    const page = await show({ mode: "far", areas: ["near"] });
    await click(page.querySelector("button")!);
    expect(picked(page, "mode")).toEqual(["near"]);
    expect(picked(page, "areas")).toEqual([]);
    expect(boxes(page, "mode")[0].getAttribute("aria-invalid")).toBe("true");
    expect(texts(page, "#field-mode-problem")).toEqual([formsCopy.problems.not_a_choice]);
  });
});

describe("a chosen answer", () => {
  it("is shown by its words, a retired one too", async () => {
    const one = await render(<>{FIELD_DISPLAYS.choice("old", OPTIONS)}</>);
    expect(one.textContent).toBe("[Old]");
    const several = await render(<>{FIELD_DISPLAYS.multi_choice(["far", "near"], OPTIONS)}</>);
    expect(texts(several, "li")).toEqual(["[Far]", "[Near]"]);
  });

  it("is shown by its words where a whole form is reviewed", async () => {
    const answers = { mode: "far", areas: ["near", "old"] };
    const page = await render(<FormReview form={form} answers={answers} />);
    expect(texts(page, "dd")).toEqual(["[Far]", "[Near][Old]"]);
  });

  it("is shown by its key where the field does not know it", async () => {
    const page = await render(<>{FIELD_DISPLAYS.choice("unknown")}</>);
    expect(page.textContent).toBe("unknown");
  });
});
