// @vitest-environment happy-dom
// Pages that are linked but not built say so, with the wireframe's wording.
import { describe, expect, it } from "vitest";
import * as contact from "@/app/(public)/contact/page";
import * as forHosts from "@/app/(public)/for-hosts/page";
import * as placements from "@/app/(public)/placements/page";
import * as privacy from "@/app/(public)/privacy/page";
import * as signIn from "@/app/(public)/sign-in/page";
import * as terms from "@/app/(public)/terms/page";
import { hrefs, render, texts } from "./render";

const PAGES = [
  ["Placements", placements, "[Page to be built.]"],
  ["For host organisations", forHosts, "[Page to be built.]"],
  ["Sign in", signIn, "[Page to be built.]"],
  ["Contact", contact, "[Contact details and contact route — to be supplied.]"],
  ["Terms", terms, "[Final terms — to be supplied.]"],
  ["Privacy", privacy, "[Privacy notice and final policy wording — to be supplied.]"],
] as const;

describe.each(PAGES)("%s page", (title, route, placeholder) => {
  it("is titled, marked as a placeholder and links home", async () => {
    const page = await render(<route.default />);
    expect(texts(page, "h1")).toEqual([title]);
    expect(page.querySelector("p")?.textContent?.startsWith(placeholder)).toBe(true);
    expect(hrefs(page, "a")).toEqual(["/"]);
    expect(texts(page, "a")).toEqual(["Back to homepage"]);
    expect(route.metadata).toEqual({ title });
  });
});
