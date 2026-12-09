// Every link on the site leads somewhere.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  footerLinks,
  headerLinks,
  homeSections,
  publicPlacementAt,
  routes,
} from "@/features/site/routes";
import { webRoot } from "../brand/css";

const app = path.join(webRoot, "src/app");
// Folders in brackets group pages and add nothing to the address.
const addresses = fs
  .readdirSync(app, { recursive: true, encoding: "utf8" })
  .filter((file) => path.basename(file) === "page.tsx")
  .map((file) => path.dirname(file).split(path.sep))
  .map((folders) => `/${folders.filter((name) => !/^(\(.*\)|\.)$/.test(name)).join("/")}`);
const linked = [...headerLinks, ...footerLinks].map((link) => link.href);

describe("routes", () => {
  it("has exactly one page for each route and no other page", () => {
    expect(addresses.sort()).toEqual(Object.values(routes).sort());
  });

  it.each([
    ["the home page and legal pages", "(public)", ["", "contact", "terms", "privacy"]],
    ["account", "(auth)", ["sign-in", "sign-up", "enter-code", "second-step"]],
  ])("keeps the %s pages in the %s area", (_, area, folders) => {
    for (const folder of folders) {
      expect(fs.existsSync(path.join(app, area, folder, "page.tsx"))).toBe(true);
    }
  });

  it("has no link outside the known routes and home sections", () => {
    const known = new Set<string>([
      ...Object.values(routes),
      ...Object.values(homeSections).map((id) => `${routes.home}#${id}`),
    ]);
    expect(linked.filter((href) => !known.has(href))).toEqual([]);
  });

  it("addresses a published placement by its slug, keeping what is not a slug from the address", () => {
    expect(publicPlacementAt("records-7")).toBe("/placements/records-7");
    expect(publicPlacementAt("a/b?c#d")).toBe("/placements/a%2Fb%3Fc%23d");
  });
});
