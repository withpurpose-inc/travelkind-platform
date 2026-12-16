// Every form whose wording Admin can change is reachable from Admin's settings.
import { currentForms } from "@travelkind/core";
import { describe, expect, it } from "vitest";
import { SETTINGS_LINKS } from "@/features/admin/links";
import { wordingCopy } from "@/features/wording/copy";
import { WORDING_FORMS } from "@/features/wording/forms";

describe("the settings links to the wording pages", () => {
  it.each(Object.entries(WORDING_FORMS))(
    "lead to the page of %s, named for it",
    (key, { page }) => {
      const link = { href: page, label: wordingCopy.forms[key as keyof typeof WORDING_FORMS].link };
      expect(SETTINGS_LINKS).toContainEqual(link);
    },
  );

  it("have one page for each form the app has, and none for another", () => {
    expect(Object.keys(WORDING_FORMS).sort()).toEqual(
      currentForms()
        .map(({ key }) => key)
        .sort(),
    );
    const pages = Object.values(WORDING_FORMS).map(({ page }) => page);
    expect(new Set(pages).size).toBe(pages.length);
  });
});
