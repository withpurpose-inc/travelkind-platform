// @vitest-environment happy-dom
// The latest applications, as Admin's overview lists them.
import "../link-status-mock";
import { describe, expect, it } from "vitest";
import { adminApplicationsCopy } from "@/features/admin-applications/copy";
import { listed } from "../admin-applications/listed";
import { hrefs, panelOf, texts } from "../site/render";
import { COUNTS, overview } from "./drawn";

describe("the latest applications", () => {
  const { recent, none } = adminApplicationsCopy;

  it("says there are none while none has been sent", async () => {
    const page = await overview();
    expect(panelOf(page, recent.title)?.textContent).toContain(none);
    expect(page.querySelector("table")).toBeNull();
  });

  it("lists the newest, each with its Host and its way in, and leads to all", async () => {
    const latest = [1, 2, 3, 4, 5, 6].map((number) =>
      listed({ id: `a${number}`, number }, { organisationId: "o1" }),
    );
    const page = await overview([], COUNTS, 0, true, true, latest);
    const section = panelOf(page, recent.title)!;
    expect(hrefs(section, "tbody a")).toEqual(
      [1, 2, 3, 4, 5].map((number) => `/admin/applications/a${number}`),
    );
    expect(section.textContent).toContain("Made-up Trust");
    expect(texts(section, ":scope > a")).toEqual([recent.all]);
    expect(hrefs(section, ":scope > a")).toEqual(["/admin/applications"]);
  });
});
