// Every link on the site leads somewhere.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { footerLinks, headerLinks, homeSections, routes } from "@/features/site/routes";
import { webRoot } from "../brand/css";

const pages = path.join(webRoot, "src/app/(public)");
const pageFile = (route: string) => path.join(pages, route, "page.tsx");
const linked = [...headerLinks, ...footerLinks].map((link) => link.href);

describe("routes", () => {
  it.each(Object.values(routes))("%s has a page", (route) => {
    expect(fs.existsSync(pageFile(route))).toBe(true);
  });

  it("has no link outside the known routes and home sections", () => {
    const known = new Set<string>([
      ...Object.values(routes),
      ...Object.values(homeSections).map((id) => `${routes.home}#${id}`),
    ]);
    expect(linked.filter((href) => !known.has(href))).toEqual([]);
  });

  it("has a page folder only for a known route", () => {
    const folders = fs
      .readdirSync(pages, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => `/${entry.name}`);
    const known: ReadonlyArray<string> = Object.values(routes);
    expect(folders.filter((folder) => !known.includes(folder))).toEqual([]);
  });
});
