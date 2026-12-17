// @vitest-environment happy-dom
// A form's buttons, its own and one on a record, while the form is on its way.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PendingButton } from "@/ui/form/pending-button";
import { RowAction } from "@/ui/form/row-action";
import { click, render } from "../site/render";

const status = vi.hoisted(() => vi.fn());
vi.mock("react-dom", async (actual) => ({
  ...(await actual<typeof import("react-dom")>()),
  useFormStatus: status,
}));

const button = async (pending: boolean, disabled = false) => {
  status.mockReturnValue({ pending });
  const page = await render(
    <PendingButton className="x" pendingLabel="Sending" disabled={disabled}>
      Send
    </PendingButton>,
  );
  return page.querySelector("button")!;
};

beforeEach(() => status.mockReturnValue({ pending: false }));

describe("a form's button", () => {
  it("says its own words, and shows nothing turning, before it is sent", async () => {
    const shown = await button(false);
    expect(shown.textContent).toBe("Send");
    expect(shown.disabled).toBe(false);
    expect(shown.querySelector(".animate-spin")).toBeNull();
  });

  it("can be held back, and then says its own words and is not sent", async () => {
    const shown = await button(false, true);
    expect(shown.textContent).toBe("Send");
    expect(shown.disabled).toBe(true);
  });

  it("says it is on its way, shows so, and takes no second sending", async () => {
    const shown = await button(true);
    expect(shown.textContent).toBe("Sending");
    expect(shown.disabled).toBe(true);
    expect(shown.querySelector(".animate-spin")?.getAttribute("aria-hidden")).toBe("true");
  });
});

describe("one of several named buttons", () => {
  const pair = async (pressed: string) => {
    const data = new FormData();
    data.set("which", pressed);
    status.mockReturnValue({ pending: true, data });
    const named = (value: string) => (
      <PendingButton className="x" name="which" value={value} pendingLabel="Sending">
        {value}
      </PendingButton>
    );
    const page = await render(
      <>
        {named("Keep")}
        {named("On")}
      </>,
    );
    return [...page.querySelectorAll("button")];
  };

  it("alone says it is sending, and neither takes a second sending", async () => {
    const buttons = await pair("On");
    expect(buttons.map(({ textContent }) => textContent)).toEqual(["Keep", "Sending"]);
    expect(buttons.map(({ disabled }) => disabled)).toEqual([true, true]);
  });
});

describe("a button on one record", () => {
  const shown = async (pending: boolean) => {
    status.mockReturnValue({ pending });
    const action = vi.fn<(data: FormData) => Promise<void>>(async () => {});
    const page = await render(
      <RowAction action={action} id="a" label="Remove a" pendingLabel="Sending">
        Remove
      </RowAction>,
    );
    return { action, button: page.querySelector("button")! };
  };

  it("is called by which record it is on, and sends its ID", async () => {
    const { action, button } = await shown(false);
    expect(button.textContent).toBe("Remove");
    expect(button.getAttribute("aria-label")).toBe("Remove a");
    await click(button);
    expect(Object.fromEntries(action.mock.calls[0][0])).toEqual({ id: "a" });
  });

  it("says it is on its way, by that name too, and takes no second sending", async () => {
    const { button } = await shown(true);
    expect(button.textContent).toBe("Sending");
    expect(button.getAttribute("aria-label")).toBeNull();
    expect(button.disabled).toBe(true);
  });
});
