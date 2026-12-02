// @vitest-environment happy-dom
// A form drawn from its definition alone: a section to fill in, and the answers
// as they are reviewed.
import { FIELD_TYPES, toForm, type FormDefinition } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { formsCopy } from "@/features/forms/copy";
import { FormReview } from "@/features/forms/form-review";
import { FIELD_DISPLAYS, FIELD_INPUTS } from "@/features/forms/inputs";
import { SectionForm } from "@/features/forms/section-form";
import { click, hrefs, render, texts } from "../site/render";

// A form no page knows of, with one field of each type.
const MADE_UP: FormDefinition = {
  key: "application",
  version: 7,
  sections: [
    {
      key: "one",
      wording: { label: "[One]", guidance: "[Guidance for one]" },
      fields: [
        { key: "name", type: "short_text", requiredFor: "signing", wording: { label: "[Name]" } },
        {
          key: "story",
          type: "long_text",
          wording: { label: "[Story]", prompt: "[Tell the story]" },
        },
        { key: "mail", type: "email_address", wording: { label: "[Mail]" } },
        { key: "site", type: "web_address", wording: { label: "[Site]" } },
        { key: "agreed", type: "tick_box", wording: { label: "[Agreed]" } },
      ],
    },
  ],
};
const form = toForm(MADE_UP);
const [section] = form.sections;

const action = vi.fn();
const show = (answers = {}, recordVersion: number | null = 3) =>
  render(
    <SectionForm
      section={section}
      answers={answers}
      formVersion={form.version}
      recordVersion={recordVersion ?? undefined}
      action={action}
      sendingLabel="[Sending]"
    />,
  );
const field = (page: ParentNode, name: string) =>
  page.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`)!;

describe("a type of field", () => {
  it("has a way to be typed and a way to be shown, for every type there is", () => {
    expect(Object.keys(FIELD_INPUTS).sort()).toEqual([...FIELD_TYPES].sort());
    expect(Object.keys(FIELD_DISPLAYS).sort()).toEqual([...FIELD_TYPES].sort());
  });
});

describe("an answer of each type", () => {
  const SAMPLES = {
    short_text: ["a line", "a line"],
    long_text: ["two\nlines", "two\nlines"],
    email_address: ["host@example.test", "host@example.test"],
    web_address: ["https://example.test", "https://example.test"],
    tick_box: [true, formsCopy.yes],
  } as const;

  it.each(FIELD_TYPES)("is shown as it is: %s", async (type) => {
    const [answer, shown] = SAMPLES[type];
    const page = await render(<>{FIELD_DISPLAYS[type](answer)}</>);
    expect(page.textContent).toBe(shown);
  });

  it("is shown as no answer for a box that is not ticked", async () => {
    const page = await render(<>{FIELD_DISPLAYS.tick_box(false)}</>);
    expect(page.textContent).toBe(formsCopy.notAnswered);
  });
});

describe("a section of a form", () => {
  it("draws every field of the definition, each as its type is typed, with the prompt as label", async () => {
    const page = await show();
    expect(texts(page, "label")).toEqual([
      "[Name]",
      `[Tell the story] ${formsCopy.optional}`,
      `[Mail] ${formsCopy.optional}`,
      `[Site] ${formsCopy.optional}`,
      `[Agreed] ${formsCopy.optional}`,
    ]);
    expect(field(page, "name")).toMatchObject({ type: "text" });
    expect(field(page, "story").tagName).toBe("TEXTAREA");
    expect(field(page, "mail")).toMatchObject({ type: "email" });
    expect(field(page, "site")).toMatchObject({ type: "url" });
    expect(field(page, "agreed")).toMatchObject({ type: "checkbox" });
    expect(page.textContent).toContain("[Guidance for one]");
  });

  it("carries the section and the versions it was filled in under, and no record version before the first save", async () => {
    const page = await show({}, null);
    expect(field(page, "tk.section").value).toBe("one");
    expect(field(page, "tk.form_version").value).toBe("7");
    expect(page.querySelector('[name="tk.record_version"]')).toBeNull();
    const saved = await show({}, 3);
    expect(saved.querySelector<HTMLInputElement>('[name="tk.record_version"]')!.value).toBe("3");
  });

  it("shows what is saved", async () => {
    const page = await show({ name: "Trust", story: "Long\ntext", agreed: true });
    expect(field(page, "name").value).toBe("Trust");
    expect(field(page, "story").value).toBe("Long\ntext");
    expect((field(page, "agreed") as HTMLInputElement).checked).toBe(true);
  });

  it("sends the section, and says it was saved", async () => {
    action.mockResolvedValue({ saved: true });
    const page = await show();
    await click(page.querySelector("button")!);
    expect(action).toHaveBeenCalledOnce();
    expect(texts(page, '[role="status"]')).toEqual([formsCopy.saved]);
    expect(page.querySelector('[role="alert"]')).toBeNull();
  });

  it("says what is wrong, in a summary that leads to each field and by each field, keeping what was typed", async () => {
    action.mockResolvedValue({
      problems: { name: "required", site: "not_a_web_address" },
      entries: { name: "", site: "nonsense", story: "kept", agreed: "on" },
    });
    const page = await show({ name: "old" });
    await click(page.querySelector("button")!);
    expect(texts(page, "ul li")).toEqual([
      `[Name]: ${formsCopy.problems.required}`,
      `[Site]: ${formsCopy.problems.not_a_web_address}`,
    ]);
    expect(hrefs(page, "ul a")).toEqual(["#field-name", "#field-site"]);
    expect(field(page, "name").getAttribute("aria-invalid")).toBe("true");
    expect(field(page, "name").id).toBe("field-name");
    expect(page.querySelector("#field-name-problem")?.textContent).toBe(
      formsCopy.problems.required,
    );
    expect(field(page, "mail").getAttribute("aria-invalid")).toBeNull();
    expect(field(page, "site").value).toBe("nonsense");
    expect(field(page, "story").value).toBe("kept");
    expect((field(page, "agreed") as HTMLInputElement).checked).toBe(true);
    // What was typed wins over what is saved, a blank answer too.
    expect(field(page, "name").value).toBe("");
  });

  it.each(["stale", "other_version"] as const)(
    "says that the %s form was shown again, with what was typed",
    async (stale) => {
      action.mockResolvedValue({ stale, entries: { name: "typed" } });
      const page = await show();
      await click(page.querySelector("button")!);
      expect(texts(page, '[role="alert"]')).toEqual([formsCopy.stale[stale]]);
      expect(field(page, "name").value).toBe("typed");
    },
  );
});

describe("the answers of a form, reviewed", () => {
  it("shows each as its type shows it, and what has no answer as none", async () => {
    const page = await render(
      <FormReview form={form} answers={{ name: "Trust", story: "a\nb", agreed: true }} />,
    );
    expect(texts(page, "h2")).toEqual(["[One]"]);
    expect(texts(page, "dt")).toEqual(["[Name]", "[Story]", "[Mail]", "[Site]", "[Agreed]"]);
    expect(texts(page, "dd")).toEqual([
      "Trust",
      "a\nb",
      formsCopy.notAnswered,
      formsCopy.notAnswered,
      formsCopy.yes,
    ]);
  });

  it("shows a field added to the definition, in the form and in the review", async () => {
    const wider = toForm({
      ...MADE_UP,
      sections: [
        {
          ...MADE_UP.sections[0],
          fields: [
            ...MADE_UP.sections[0].fields,
            { key: "extra", type: "short_text", wording: { label: "[Extra]" } },
          ],
        },
      ],
    });
    const typed = await render(
      <SectionForm
        section={wider.sections[0]}
        answers={{ extra: "added" }}
        formVersion={1}
        action={action}
        sendingLabel="x"
      />,
    );
    expect(field(typed, "extra").value).toBe("added");
    const reviewed = await render(<FormReview form={wider} answers={{ extra: "added" }} />);
    expect(texts(reviewed, "dt")).toContain("[Extra]");
    expect(texts(reviewed, "dd")).toContain("added");
  });
});

describe("the box to tick", () => {
  const tick = (extra: object) =>
    render(
      <>
        {FIELD_INPUTS.tick_box({ name: "agreed", label: "[Agreed]", required: false, ...extra })}
      </>,
    );

  it("points to its help, and to what is wrong with it, both", async () => {
    const page = await tick({ hint: "[Help]", fault: "problem-id" });
    const box = page.querySelector("input")!;
    expect(box.getAttribute("aria-describedby")).toBe(`problem-id ${box.id}-hint`);
    expect(texts(page, `#${box.id}-hint`)).toEqual(["[Help]"]);
    expect(box.getAttribute("aria-invalid")).toBe("true");
  });

  it("points to nothing, and shows no help, where it has none", async () => {
    const box = (await tick({})).querySelector("input")!;
    expect(box.hasAttribute("aria-describedby")).toBe(false);
    expect(box.hasAttribute("aria-invalid")).toBe(false);
    expect(document.querySelector("p[id$='-hint']")).toBeNull();
  });
});
