// @vitest-environment happy-dom
// A section with a button that saves and one that saves and goes on.
import { currentForm } from "@travelkind/core";
import { describe, expect, it, vi } from "vitest";
import { SectionForm } from "@/features/forms/section-form";
import { click, render } from "../site/render";

const form = currentForm("application");
const [section] = form.sections;
const action = vi.fn();
const show = () =>
  render(
    <SectionForm
      section={section}
      answers={{}}
      stage="application_submission"
      formVersion={form.version}
      action={action}
      sendingLabel="[Sending]"
      saveLabel="[Keep]"
      onward={{ label: "[On]", sendingLabel: "[Going]" }}
      asked="[Why?]"
    />,
  );

describe("a section that saves and goes on", () => {
  it("has a button of each kind, which say which of them sent it", async () => {
    const page = await show();
    const buttons = [...page.querySelectorAll("button")];
    expect(buttons.map(({ textContent }) => textContent)).toEqual(["[Keep]", "[On]→"]);
    expect(buttons.map(({ name, value }) => [name, value])).toEqual([
      ["tk.next", "save"],
      ["tk.next", "onward"],
    ]);
    expect(page.querySelector('[name="tk.asked"]')?.getAttribute("value")).toBe("[Why?]");
  });

  it("says why the record took none of it, and keeps what was typed", async () => {
    action.mockResolvedValueOnce({ refusal: "[Not taken]", entries: { name: "Typed" } });
    const page = await show();
    await click(page.querySelector('button[value="onward"]')!);
    expect(page.querySelector("[role=alert]")?.textContent).toContain("[Not taken]");
    expect(page.querySelector<HTMLInputElement>('[name="name"]')!.value).toBe("Typed");
  });
});
