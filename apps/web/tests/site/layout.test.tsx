// The document itself: language, title, icon and the frame around public pages.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import AuthLayout from "@/app/(auth)/layout";
import PublicLayout from "@/app/(public)/layout";
import RootLayout, { metadata } from "@/app/layout";
import { siteCopy } from "@/features/site/copy";
import { SiteFrame } from "@/features/site/site-frame";
import { LOGO } from "@/ui/brand-lockup";
import { webRoot } from "../brand/css";

vi.mock("next/font/google", () => ({ Montserrat: () => ({ variable: "sans" }) }));
vi.mock("next/font/local", () => ({ default: () => ({ variable: "wordmark" }) }));
vi.mock("../../src/app/globals.css", () => ({}));

describe("document", () => {
  it("is titled and described with the site's wording", () => {
    expect(metadata.title).toEqual({ default: siteCopy.meta.title, template: "%s — TravelKind" });
    expect(metadata.description).toBe(siteCopy.meta.description);
    expect(JSON.stringify(metadata)).not.toMatch(/create next app/i);
  });

  const props = { children: "page", params: Promise.resolve({}) };

  it("declares its language and lets Next manage smooth scrolling", () => {
    const html = RootLayout(props);
    expect(html.type).toBe("html");
    expect(html.props.lang).toBe("en");
    expect(html.props["data-scroll-behavior"]).toBe("smooth");
    expect(html.props.className.split(" ")).toEqual(
      expect.arrayContaining(["scroll-smooth", "motion-reduce:scroll-auto"]),
    );
  });

  it("puts the page in the body", () => {
    const body = RootLayout(props).props.children;
    expect(body.type).toBe("body");
    expect(body.props.children).toBe("page");
  });

  it.each([
    ["public", PublicLayout],
    ["sign-in", AuthLayout],
  ])("puts every %s page inside the shared frame", (_, Layout) => {
    const element = Layout(props);
    expect(element.type).toBe(SiteFrame);
    expect(element.props.children).toBe("page");
  });

  it("has a square, small browser icon", () => {
    const icon = fs.readFileSync(path.join(webRoot, "src/app/icon.png"));
    const [width, height] = [icon.readUInt32BE(16), icon.readUInt32BE(20)];
    expect([width, height]).toEqual([192, 192]);
    expect(icon.byteLength).toBeLessThan(20_000);
  });

  it("describes the logo with its real size", () => {
    const logo = fs.readFileSync(path.join(webRoot, "public", LOGO.src));
    expect([logo.readUInt32BE(16), logo.readUInt32BE(20)]).toEqual([LOGO.width, LOGO.height]);
  });
});
