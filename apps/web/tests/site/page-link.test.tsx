// @vitest-environment happy-dom
// Links behave as they would in a plain browser, where Next's router falls short.
import type Link from "next/link";
import type { ComponentProps } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { HandoffLink } from "@/ui/handoff-link";
import { followLink, PageLink } from "@/ui/page-link";
import { readSource, sources } from "../brand/css";
import { click, render, visit } from "./render";

// Next calls onNavigate only inside a running app. This stands in for that part
// of its documented contract: onClick always, then onNavigate.
vi.mock("next/link", () => ({
  default: ({ href, onClick, onNavigate, ...props }: ComponentProps<typeof Link>) => (
    <a
      {...props}
      href={String(href)}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
        onNavigate?.({ preventDefault: () => {} });
      }}
    />
  ),
}));

const SITE = "http://localhost";
const load = vi.fn();
const preventDefault = vi.fn();
const scrolled = vi.fn();
let section: HTMLElement;

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window.location, "assign").mockImplementation(load);
  section = document.body.appendChild(document.createElement("section"));
  section.id = "about";
  section.scrollIntoView = scrolled;
});

const follow = (from: string, href: string) => {
  visit(`${SITE}${from}`);
  followLink(href, { preventDefault });
};

describe("a link to a section of the open page", () => {
  it.each(["/", "/#how-it-works", "/#about"])("scrolls and moves the keyboard, from %s", (from) => {
    follow(from, "/#about");
    expect(scrolled).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(section);
    expect(section.getAttribute("tabindex")).toBe("-1");
    expect(load).not.toHaveBeenCalled();
  });

  it("is left to the router to record when the address changes", () => {
    follow("/", "/#about");
    expect(preventDefault).not.toHaveBeenCalled();
  });

  it("is not sent to the router when the address stays the same", () => {
    follow("/#about", "/#about");
    expect(preventDefault).toHaveBeenCalledOnce();
  });

  it("works for a bare #target on any page", () => {
    follow("/for-hosts", "#about");
    expect(document.activeElement).toBe(section);
    expect(load).not.toHaveBeenCalled();
  });

  it("skips a copy of the target on a page that is hidden", () => {
    const left = document.body.appendChild(document.createElement("div"));
    left.style.display = "none";
    left.append(section);
    const shown = document.body.appendChild(document.createElement("section"));
    shown.id = section.id;
    shown.scrollIntoView = scrolled;
    follow("/", "/#about");
    expect(document.activeElement).toBe(shown);
    expect(scrolled).toHaveBeenCalledOnce();
  });

  it("keeps a tab order the target already has", () => {
    section.setAttribute("tabindex", "0");
    follow("/", "/#about");
    expect(section.getAttribute("tabindex")).toBe("0");
  });

  it("does nothing more when the target is missing", () => {
    expect(() => follow("/", "/#missing")).not.toThrow();
    expect(scrolled).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
  });
});

describe("a link the browser should load itself", () => {
  it.each([
    ["the open page", "/contact", "/contact"],
    ["the open page without its section", "/#about", "/"],
    ["a section of another page", "/for-hosts", "/#about"],
    ["the open page, dropping its query", "/contact?ref=mail", "/contact"],
  ])("loads %s", (_, from, href) => {
    follow(from, href);
    expect(preventDefault).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledExactlyOnceWith(`${SITE}${href}`);
  });
});

describe("any other link", () => {
  it.each([
    ["another page", "/", "/contact"],
    ["the same path with another query", "/placements?q=a", "/placements?q=b"],
  ])("goes to the router: %s", (_, from, href) => {
    follow(from, href);
    expect(preventDefault).not.toHaveBeenCalled();
    expect(load).not.toHaveBeenCalled();
    expect(scrolled).not.toHaveBeenCalled();
  });
});

describe("HandoffLink", () => {
  it.each(["otpauth://totp/x?secret=A", "data:text/plain,a"])("leads to %s", async (href) => {
    const page = await render(<HandoffLink href={href}>Go</HandoffLink>);
    expect(page.querySelector("a")?.getAttribute("href")).toBe(href);
  });

  it.each(["/sign-in", "https://example.test", "#about", "javascript:alert(1)"])(
    "makes no link to %s",
    (href) => {
      expect(() => HandoffLink({ href })).toThrow("PageLink");
    },
  );
});

describe("PageLink", () => {
  it("applies the rules when clicked and keeps the caller's handler", async () => {
    visit(`${SITE}/#about`);
    const clicked = vi.fn();
    const page = await render(
      <PageLink href="/#about" onClick={clicked}>
        About
      </PageLink>,
    );
    await click(page.querySelectorAll("a")[0]);
    expect(clicked).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(section);
  });

  it("opens a part that is shut, and takes the keyboard to its summary", () => {
    visit(`${SITE}/form`);
    const part = document.body.appendChild(document.createElement("details"));
    part.id = "section-two";
    part.innerHTML = "<summary>Two</summary><p>Inside</p>";
    part.scrollIntoView = scrolled;
    followLink("#section-two", { preventDefault });
    expect(part.open).toBe(true);
    expect(document.activeElement).toBe(part.querySelector("summary"));
    expect(part.hasAttribute("tabindex")).toBe(false);
    expect(scrolled).toHaveBeenCalledOnce();
  });

  it("is the only way the app makes a link", () => {
    const components = sources.filter((file) => file.endsWith(".tsx"));
    const own = components.filter((file) =>
      /from ["']next\/link["']|<a[\s>]/.test(readSource(file)),
    );
    // The other makes only links that lead to no page, and refuses the rest.
    expect(own.sort()).toEqual(["ui/handoff-link.tsx", "ui/page-link.tsx"]);
  });
});
