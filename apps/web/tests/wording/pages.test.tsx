// @vitest-environment happy-dom
// Admin's page for the wording of each form that has one.
import { currentForm, WORDING_LIMITS, type EditableWording, type FormKey } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import OrganisationWording, {
  generateMetadata as organisationTitle,
} from "@/app/admin/settings/content/organisation/page";
import ApplicationWording, {
  generateMetadata as applicationTitle,
} from "@/app/admin/settings/content/application/page";
import PlacementWording, {
  generateMetadata as placementTitle,
} from "@/app/admin/settings/content/placement/page";
import { WORDING_FORMS } from "@/features/wording/forms";
import { wordingCopy } from "@/features/wording/copy";
import { click, put, render, texts } from "../site/render";

const actions = vi.hoisted(() => ({
  sendOrganisationWording: vi.fn(),
  sendPlacementWording: vi.fn(),
  sendApplicationWording: vi.fn(),
}));
const services = vi.hoisted(() => ({ editable: vi.fn() }));
vi.mock("@/app/admin/settings/content/organisation/actions", () => actions);
vi.mock("@/app/admin/settings/content/placement/actions", () => actions);
vi.mock("@/app/admin/settings/content/application/actions", () => actions);
const guard = vi.hoisted(() => ({ requireRole: vi.fn(), hasRole: vi.fn() }));
vi.mock("@/server/guard", () => guard);
vi.mock("@/server/services", () => ({ getServices: () => ({ wording: services }) }));

const CASES = [
  {
    key: "organisation_details",
    Page: OrganisationWording,
    generateMetadata: organisationTitle,
    action: actions.sendOrganisationWording,
    title: wordingCopy.forms.organisation_details.title,
    entry: wordingCopy.audience.entry.host,
  },
  {
    key: "placement",
    Page: PlacementWording,
    generateMetadata: placementTitle,
    action: actions.sendPlacementWording,
    title: wordingCopy.forms.placement.title,
    entry: wordingCopy.audience.entry.host,
  },
  {
    key: "application",
    Page: ApplicationWording,
    generateMetadata: applicationTitle,
    action: actions.sendApplicationWording,
    title: wordingCopy.forms.application.title,
    // Those who type an application are Volunteers, not Hosts.
    entry: wordingCopy.audience.entry.volunteer,
  },
] as const satisfies ReadonlyArray<{ key: FormKey } & Record<string, unknown>>;

const item = (
  formKey: FormKey,
  target: "section" | "field",
  targetKey: string,
  defaults: EditableWording["defaults"],
  changes: Partial<EditableWording> = {},
): EditableWording => ({
  target: { formKey, target, targetKey },
  current: defaults,
  defaults,
  version: 0,
  ...changes,
});

// Every section and field of the form, none changed, unless said.
const listed = (
  formKey: FormKey,
  changes: { section?: Partial<EditableWording>; field?: Partial<EditableWording> } = {},
) =>
  services.editable.mockResolvedValue({
    outcome: "listed",
    sections: currentForm(formKey).sections.map((section, at) => ({
      section: item(
        formKey,
        "section",
        section.key,
        section.wording,
        at === 0 ? changes.section : {},
      ),
      fields: section.fields.map((field, index) =>
        item(
          formKey,
          "field",
          field.key,
          field.wording,
          at === 0 && index === 0 ? changes.field : {},
        ),
      ),
    })),
  });

const formOf = (page: ParentNode, key: string) =>
  page.querySelector<HTMLFormElement>(`form:has(input[name="tk.key"][value="${key}"])`)!;
const box = (form: ParentNode, name: string) =>
  form.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[name="${name}"]`);

beforeEach(() => {
  vi.resetAllMocks();
  guard.requireRole.mockResolvedValue({ userId: "a1", roles: ["admin"], emailVerified: true });
  guard.hasRole.mockResolvedValue(true);
});

describe.each(CASES)(
  "the page for the wording of $key",
  ({ key, Page, generateMetadata, title, entry }) => {
    const FORM = currentForm(key);
    const [SECTION] = FORM.sections;
    const FIELD = SECTION.fields[0];

    it("has a section for each of the form's, each with a form for it and for each of its fields", async () => {
      listed(key);
      const page = await render(await Page());
      expect(texts(page, "h1")).toEqual([title]);
      expect(texts(page, "summary span:first-child")).toEqual(
        FORM.sections.map(({ wording }, at) => wordingCopy.section(at + 1, wording.label)),
      );
      const fieldCount = FORM.sections.reduce((sum, { fields }) => sum + fields.length, 0);
      expect(page.querySelectorAll("form")).toHaveLength(FORM.sections.length + fieldCount);
      expect(texts(page, "legend")[0]).toBe(SECTION.wording.label);
      expect(texts(page, "legend")[1]).toBe(FIELD.wording.label);
    });

    it("gives a section a label and help text, and a field a label, a question and help text", async () => {
      listed(key);
      const page = await render(await Page());
      const names = (form: HTMLFormElement) =>
        [...form.querySelectorAll("input:not([type=hidden]), textarea")].map((one) =>
          one.getAttribute("name"),
        );
      expect(names(formOf(page, SECTION.key))).toEqual(["label", "guidance"]);
      expect(names(formOf(page, FIELD.key))).toEqual(["label", "prompt", "guidance"]);
      expect(formOf(page, FIELD.key).querySelector("textarea")?.getAttribute("name")).toBe(
        "guidance",
      );
    });

    it("names what each form is for and what it was based on", async () => {
      listed(key, { field: { version: 4 } });
      const form = formOf(await render(await Page()), FIELD.key);
      expect(box(form, "tk.target")?.value).toBe("field");
      expect(box(form, "tk.version")?.value).toBe("4");
      expect(box(formOf(form.ownerDocument.body, SECTION.key), "tk.target")?.value).toBe("section");
    });

    it("shows the wording Hosts see in each box, the default under it, and how much it may hold", async () => {
      listed(key, { field: { current: { ...FIELD.wording, label: "Changed", prompt: "Asked" } } });
      const form = formOf(await render(await Page()), FIELD.key);
      expect(box(form, "label")?.value).toBe("Changed");
      expect(box(form, "prompt")?.value).toBe("Asked");
      expect(box(form, "label")?.getAttribute("maxlength")).toBe(String(WORDING_LIMITS.label));
      expect(box(form, "guidance")?.getAttribute("maxlength")).toBe(
        String(WORDING_LIMITS.guidance),
      );
      const hints = texts(form, "p[id$=-hint]");
      expect(hints[0]).toBe(wordingCopy.defaultIs(FIELD.wording.label));
      // A field with no default question or help says so.
      expect(hints[1]).toBe(
        FIELD.wording.prompt ? wordingCopy.defaultIs(FIELD.wording.prompt) : wordingCopy.noDefault,
      );
      expect(box(form, "label")?.getAttribute("aria-describedby")).toBe(
        form.querySelector("p[id$=-hint]")?.id,
      );
    });

    it("says who sees each piece, and how much of its limit each holds", async () => {
      listed(key, { field: { current: { ...FIELD.wording, label: "Changed" } } });
      const form = formOf(await render(await Page()), FIELD.key);
      const marks = texts(form, "p:has(> span.tabular-nums) > span:first-child");
      // A label is read on previews and the public page; the others only where typed.
      expect(marks).toEqual([wordingCopy.audience.shared, entry, entry]);
      const counts = texts(form, "span.tabular-nums");
      expect(counts[0]).toBe(wordingCopy.count("Changed".length, WORDING_LIMITS.label));
      expect(counts[2]).toBe(
        wordingCopy.count((FIELD.wording.guidance ?? "").length, WORDING_LIMITS.guidance),
      );
    });

    it("counts again as a piece is typed", async () => {
      listed(key);
      const form = formOf(await render(await Page()), FIELD.key);
      await put(box(form, "label")!, "Four");
      expect(texts(form, "span.tabular-nums")[0]).toBe(wordingCopy.count(4, WORDING_LIMITS.label));
    });

    it("offers no reset for wording that was reset, though it has a version", async () => {
      listed(key, { field: { version: 3 } });
      const form = formOf(await render(await Page()), FIELD.key);
      expect(form.textContent).not.toContain(wordingCopy.changed);
      expect(texts(form, "button")).toEqual([wordingCopy.save]);
    });

    it("says that wording is changed from the default, and offers to reset only what is", async () => {
      listed(key, { field: { version: 1, current: { ...FIELD.wording, label: "Changed" } } });
      const page = await render(await Page());
      const changed = formOf(page, FIELD.key);
      expect(changed.textContent).toContain(wordingCopy.changed);
      expect(texts(changed, "button")).toEqual([wordingCopy.save, wordingCopy.reset]);
      const untouched = formOf(page, SECTION.key);
      expect(untouched.textContent).not.toContain(wordingCopy.changed);
      expect(texts(untouched, "button")).toEqual([wordingCopy.save]);
    });

    it("sends someone who is not signed in as an Admin back to this page after signing in", async () => {
      listed(key);
      await Page();
      expect(guard.requireRole).toHaveBeenCalledWith("admin", WORDING_FORMS[key].page);
    });

    it("titles the page for an Admin and for nobody else", async () => {
      expect(await generateMetadata()).toEqual({ title });
      guard.hasRole.mockResolvedValue(false);
      expect(await generateMetadata()).toEqual({});
    });

    it("shows nothing when it is not for the person asking", async () => {
      services.editable.mockResolvedValue({ outcome: "denied" });
      expect((await render(await Page())).querySelector("form")).toBeNull();
    });
  },
);

describe.each(CASES)("sending wording on the $key page", ({ key, Page, action }) => {
  const FORM = currentForm(key);
  const FIELD = FORM.sections[0].fields[0];

  const send = async (button: number) => {
    listed(key, { field: { version: 1, current: { ...FIELD.wording, label: "Changed" } } });
    const page = await render(await Page());
    const form = formOf(page, FIELD.key);
    await click(form.querySelectorAll("button")[button]);
    return { page, form };
  };

  it("sends what is in the boxes with Save, and says it was saved", async () => {
    action.mockResolvedValue({ done: "saved" });
    const { form } = await send(0);
    const [, sentForm] = action.mock.calls[0];
    expect(sentForm.get("label")).toBe("Changed");
    expect(sentForm.get("tk.key")).toBe(FIELD.key);
    expect(texts(form, '[role="status"]')).toEqual([wordingCopy.done.saved]);
  });

  it("asks to reset with Reset, and says it was", async () => {
    action.mockResolvedValue({ done: "reset" });
    const { form } = await send(1);
    expect(action.mock.calls[0][1].get("tk.intent")).toBe("reset");
    expect(texts(form, '[role="status"]')).toEqual([wordingCopy.done.reset]);
  });

  it("says what is wrong with a piece, which box it is with, and keeps what was typed", async () => {
    action.mockResolvedValue({
      error: "required",
      part: "label",
      typed: { label: "" },
    });
    const { form } = await send(0);
    expect(texts(form, '[role="alert"]')).toEqual([wordingCopy.errors.required]);
    expect(box(form, "label")?.getAttribute("aria-invalid")).toBe("true");
    expect(box(form, "prompt")?.hasAttribute("aria-invalid")).toBe(false);
    expect(box(form, "label")?.value).toBe("");
    expect(box(form, "prompt")?.value).toBe(FIELD.wording.prompt ?? "");
  });

  it.each(["stale", "gone"] as const)("says that it is %s, pointing at no box", async (error) => {
    action.mockResolvedValue({ error });
    const { form } = await send(0);
    expect(texts(form, '[role="alert"]')).toEqual([wordingCopy.errors[error]]);
    expect(form.querySelector("[aria-invalid]")).toBeNull();
  });
});
