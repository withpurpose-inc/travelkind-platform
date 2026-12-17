// @vitest-environment happy-dom
// The two pages of applying, in each state a Volunteer can be in.
import { guard } from "../server-action-mocks";
import { visitor } from "../visitor-mock";
import { currentForm } from "@travelkind/core";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ApplyReview from "@/app/(public)/placements/[slug]/apply/review/page";
import Apply from "@/app/(public)/placements/[slug]/apply/page";
import { applyCopy } from "@/features/apply/copy";
import { formsCopy } from "@/features/forms/copy";
import { hostCopy } from "@/features/host/copy";
import { buttonWith, hrefs, panelOf, render, texts } from "../site/render";

const services = vi.hoisted(() => ({
  applications: { standing: vi.fn() },
  forms: { form: vi.fn() },
  placements: { published: vi.fn() },
}));
vi.mock("@/server/services", () => ({ getServices: () => services }));
vi.mock("@/features/apply/actions", () => ({
  startApplication: () => undefined,
  saveApplication: () => undefined,
  submitApplication: () => undefined,
  discardApplication: () => undefined,
}));
// Read once for a request, however many parts of the page ask: not here.
vi.mock("react", async (actual) => ({
  ...(await actual<typeof import("react")>()),
  cache: (work: object) => work,
}));

const AT = "/placements/records-7/apply";
const actor = { userId: "volunteer" };
const params = { params: Promise.resolve({ slug: "records-7" }) } as never;
const { steps, editor, review, sent, explain } = applyCopy;

const PLACEMENT = {
  number: 7,
  slug: "records-7",
  answers: { title: "Records and training", location: "Made-up town" },
  host: "Made-up Trust",
};
const COMPLETE = { name: "Vee", experience: "Years", availability: "May" };
const draft = (answers: Record<string, string> = COMPLETE, status = "draft") => ({
  id: "app-1",
  version: 4,
  number: 3,
  status,
  answers,
  submittedAt: status === "draft" ? undefined : new Date("2030-02-03T09:00:00Z"),
});
const open = (more: object = {}) => ({ outcome: "open", questionChanged: false, ...more });

const applyPage = async () => render(await Apply(params));
const reviewPage = async () => render(await ApplyReview(params));
const current = (page: ParentNode) => page.querySelector("[aria-current=step]")?.textContent;

beforeEach(() => {
  vi.resetAllMocks();
  visitor.currentVisitor.mockResolvedValue({ status: "signed-in" });
  guard.requireRole.mockResolvedValue(actor);
  services.forms.form.mockImplementation(async (key) => currentForm(key));
  services.placements.published.mockResolvedValue(PLACEMENT);
  services.applications.standing.mockResolvedValue(open());
});

describe.each([
  ["the apply page", applyPage, AT],
  ["the review page", reviewPage, `${AT}/review`],
])("who reaches %s", (_, page, path) => {
  it("sends someone signed out to sign up, and back", async () => {
    visitor.currentVisitor.mockResolvedValue({ status: "signed-out" });
    await expect(page()).rejects.toThrow(`redirected to /sign-up?next=${encodeURIComponent(path)}`);
    expect(services.applications.standing).not.toHaveBeenCalled();
  });

  it("asks for the Volunteer role", async () => {
    guard.requireRole.mockRejectedValue(new Error("turned away"));
    await expect(page()).rejects.toThrow("turned away");
    expect(guard.requireRole).toHaveBeenCalledWith("volunteer", path);
  });

  it.each(["unavailable", "denied"])("is no page where core says %s", async (outcome) => {
    services.applications.standing.mockResolvedValue({ outcome });
    await expect(page()).rejects.toThrow("no such page");
  });

  it("is no page for an address that names none published", async () => {
    services.placements.published.mockResolvedValue(undefined);
    await expect(page()).rejects.toThrow("no such page");
  });
});

describe("applying, before a draft", () => {
  it("says which placement, and what comes before the questions, with a way back", async () => {
    const page = await applyPage();
    expect(texts(page, "h1")).toEqual([applyCopy.title]);
    expect(page.textContent).toContain("Records and training");
    expect(page.textContent).toContain("PLC-007 · Made-up Trust");
    expect(panelOf(page, explain.heading)?.textContent).toContain(explain.body);
    expect(buttonWith(page, explain.continue)).toBeDefined();
    expect(hrefs(page, "a")).toEqual(["/placements/records-7", "/placements/records-7"]);
    expect(current(page)).toContain(steps.explain);
    expect(page.querySelector("textarea")).toBeNull();
  });

  it("names a host with no name by what it is", async () => {
    services.placements.published.mockResolvedValue({ ...PLACEMENT, host: undefined });
    expect((await applyPage()).textContent).toContain(`PLC-007 · ${hostCopy.unnamed}`);
  });

  it("tells a member of the placement's organisation they cannot, and offers nothing", async () => {
    services.applications.standing.mockResolvedValue({ outcome: "own_placement" });
    const page = await applyPage();
    expect(page.textContent).toContain(applyCopy.own);
    expect(page.querySelector("form, button")).toBeNull();
  });
});

describe("filling in a draft", () => {
  const drafting = (more: object = {}) =>
    services.applications.standing.mockResolvedValue(open({ application: draft({}), ...more }));

  it("asks the form's questions, with the Host's own in its words, and counts what is needed", async () => {
    drafting({ question: "Why records?" });
    const page = await applyPage();
    expect(texts(page, "label")).toContain(`Why records? ${formsCopy.optional}`);
    expect(page.querySelector('[name="tk.asked"]')?.getAttribute("value")).toBe("Why records?");
    expect(page.querySelector("progress")?.getAttribute("max")).toBe("3");
    expect(page.querySelector("progress")?.getAttribute("value")).toBe("0");
    expect(buttonWith(page, editor.save)).toBeDefined();
    expect(buttonWith(page, editor.review)).toBeDefined();
    expect(buttonWith(page, editor.discardConfirm)).toBeDefined();
    expect(current(page)).toContain(steps.answer);
  });

  it("has no question field where the Host asks none", async () => {
    drafting();
    const page = await applyPage();
    expect(page.querySelector('[name="placement_answer"]')).toBeNull();
    expect(page.querySelector('[name="tk.asked"]')).toBeNull();
  });

  it("says when the Host has changed the question, and only then", async () => {
    drafting({ question: "Why training?", questionChanged: true });
    expect((await applyPage()).textContent).toContain(editor.questionChanged);
    drafting({ question: "Why training?" });
    expect((await applyPage()).textContent).not.toContain(editor.questionChanged);
  });
});

describe("looking a draft over", () => {
  const drafted = (answers?: Record<string, string>, more: object = {}) =>
    services.applications.standing.mockResolvedValue(
      open({ application: draft(answers), ...more }),
    );

  it("shows each answer with the way back to change it, and lets it be sent", async () => {
    drafted();
    const page = await reviewPage();
    expect(page.textContent).toContain("Years");
    expect(hrefs(page, "dd a")).toContain(`${AT}#field-experience`);
    expect(page.querySelector("dd a")?.getAttribute("aria-label")).toBe(
      review.changeOf("Your name"),
    );
    expect(buttonWith(page, review.submit)?.disabled).toBe(false);
    expect(page.textContent).not.toContain(review.incomplete);
    expect(current(page)).toContain(steps.review);
  });

  it("holds the send back, and says why, while answers are missing", async () => {
    drafted({ name: "Vee" });
    const page = await reviewPage();
    expect(page.textContent).toContain(review.incomplete);
    expect(buttonWith(page, review.submit)?.disabled).toBe(true);
  });

  it("holds the send back while the answer is to a question since changed", async () => {
    drafted(
      { ...COMPLETE, placement_answer: "Mine" },
      {
        question: "Why training?",
        questionChanged: true,
      },
    );
    const page = await reviewPage();
    expect(page.textContent).toContain(editor.questionChanged);
    expect(buttonWith(page, review.submit)?.disabled).toBe(true);
  });

  it.each([
    ["nothing started", open()],
    ["one sent", open({ application: draft(COMPLETE, "submitted") })],
    ["their own placement", { outcome: "own_placement" }],
  ])("is left for the first page with %s", async (_, standing) => {
    services.applications.standing.mockResolvedValue(standing);
    await expect(reviewPage()).rejects.toThrow(new RegExp(`redirected to ${AT}$`));
  });
});

describe("an application that has been sent", () => {
  it("shows its reference, what was written and the way to follow it", async () => {
    services.applications.standing.mockResolvedValue(
      open({ application: draft(COMPLETE, "submitted") }),
    );
    const page = await applyPage();
    expect(panelOf(page, sent.heading)?.textContent).toContain("APP-003");
    expect(page.querySelector("time")?.getAttribute("datetime")).toBe("2030-02-03T09:00:00.000Z");
    expect(page.textContent).toContain("Years");
    expect(page.querySelector("form, textarea, button")).toBeNull();
    expect(hrefs(page, "a")).toEqual([
      "/placements/records-7",
      "/volunteer/applications/app-1",
      "/volunteer",
      "/placements",
    ]);
    expect(current(page)).toContain(steps.sent);
  });

  it.each(["selected", "not_selected", "declined", "withdrawn", "committed"])(
    "is left for its own page once it has moved on: %s",
    async (status) => {
      services.applications.standing.mockResolvedValue(
        open({ application: draft(COMPLETE, status) }),
      );
      await expect(applyPage()).rejects.toThrow("redirected to /volunteer/applications/app-1");
    },
  );
});
