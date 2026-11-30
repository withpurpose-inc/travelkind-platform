// @vitest-environment happy-dom
// The shared header and footer: landmarks, navigation and the mobile menu.
import { act } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { SiteFrame } from "@/features/site/site-frame";
import { LOGO } from "@/ui/brand-lockup";
import { WIDE_QUERY } from "@/ui/breakpoint";
import { readSource, readTokens, TOKENS_FILE } from "../brand/css";
import { click, hrefs, render, resizeTo, texts, unmountAll } from "./render";

// `unknown`, while set, is what reading the path waits for.
const location = vi.hoisted(() => ({ path: "/", unknown: undefined as Promise<void> | undefined }));
vi.mock("next/navigation", () => ({
  usePathname: () => {
    if (location.unknown) throw location.unknown;
    return location.path;
  },
}));

const HEADER = 'header nav[aria-label="Main navigation"]';
const FOOTER = 'footer nav[aria-label="Footer"]';
const frame = () => (
  <SiteFrame>
    <p>content</p>
  </SiteFrame>
);
let page: HTMLElement;

// Replaces the header menu's togglePopover, which happy-dom lacks.
const stubToggle = (scope: ParentNode, toggle: ReturnType<typeof vi.fn> | undefined) => {
  const menu = scope.querySelector(HEADER);
  if (!menu) throw new Error("no header menu");
  Object.assign(menu, { togglePopover: toggle });
};

beforeEach(async () => {
  location.path = "/";
  location.unknown = undefined;
  page = await render(frame());
});

describe("landmarks", () => {
  it("are header, main and footer, in that order", () => {
    const tags = [...page.children].map((element) => element.tagName);
    expect(tags).toEqual(["A", "HEADER", "MAIN", "FOOTER"]);
    expect(page.querySelector("main")?.textContent).toBe("content");
  });

  it("start with a skip link to the main content, which can take focus", () => {
    const skip = page.children[0];
    const main = page.querySelector("main");
    expect(skip.textContent).toBe("Skip to content");
    expect(skip.getAttribute("href")).toBe(`#${main?.id}`);
    expect(main?.getAttribute("tabindex")).toBe("-1");
  });
});

describe("navigation", () => {
  it("lists the header links in the wireframe's order", () => {
    expect(texts(page, `${HEADER} a`)).toEqual([
      "Placements",
      "How it works",
      "About",
      "For host organisations",
      "Sign in↗",
    ]);
    expect(hrefs(page, `${HEADER} a`)).toEqual([
      "/placements",
      "/#how-it-works",
      "/#about",
      "/for-hosts",
      "/sign-in",
    ]);
  });

  it("lists the footer links in order, without reviewer wording", () => {
    expect(texts(page, `${FOOTER} a`)).toEqual([
      "Home",
      "Sign in",
      "For host organisations",
      "Contact",
      "Terms",
      "Privacy",
    ]);
    expect(hrefs(page, `${FOOTER} a`)).toEqual([
      "/",
      "/sign-in",
      "/for-hosts",
      "/contact",
      "/terms",
      "/privacy",
    ]);
    expect(page.textContent).not.toMatch(/preview|wireframe|Phase/i);
  });

  it("gives every header and footer control a full-size tap target", () => {
    const controls = [...page.querySelectorAll("header a, header button, footer a")];
    const small = controls.filter((control) => !control.classList.contains("tap-target"));
    expect(controls.length).toBeGreaterThan(10);
    expect(small.map((control) => control.textContent)).toEqual([]);
  });

  it("marks no link as current on the home page", () => {
    expect(page.querySelectorAll("[aria-current]")).toHaveLength(0);
  });

  it("marks only the link to the page being read", async () => {
    location.path = "/for-hosts";
    const other = await render(frame());
    expect(texts(other, `${HEADER} [aria-current="page"]`)).toEqual(["For host organisations"]);
  });
});

describe("mobile menu", () => {
  it("is a native popover opened by the Menu button", () => {
    const button = page.querySelector("header button");
    const menu = page.querySelector(HEADER);
    expect(button?.textContent).toBe("Menu");
    expect(button?.getAttribute("type")).toBe("button");
    expect(button?.getAttribute("popovertarget")).toBe(menu?.id);
    expect(menu?.getAttribute("popover")).toBe("auto");
  });

  it("has a Close button inside it that only closes", () => {
    const menu = page.querySelector(HEADER);
    const close = menu?.querySelector("button");
    expect(close?.textContent).toBe("Close");
    expect(close?.getAttribute("popovertarget")).toBe(menu?.id);
    expect(close?.getAttribute("popovertargetaction")).toBe("hide");
  });

  it("closes when one of its links is followed", async () => {
    const toggle = vi.fn();
    stubToggle(page, toggle);
    await click(page.querySelectorAll(`${HEADER} a`)[2]);
    expect(toggle).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("raises no error where popovers are not supported", async () => {
    stubToggle(page, undefined);
    const errors = vi.fn();
    window.addEventListener("error", errors);
    await click(page.querySelectorAll(`${HEADER} a`)[0]);
    window.removeEventListener("error", errors);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe("mobile menu before the current page is known", () => {
  let becomeKnown: () => Promise<void>;

  beforeEach(async () => {
    await unmountAll();
    let settle = () => {};
    location.unknown = new Promise<void>((resolve) => (settle = resolve));
    location.path = "/for-hosts";
    becomeKnown = () =>
      act(async () => {
        location.unknown = undefined;
        settle();
      });
    page = await render(frame());
  });

  // Replacing it would close it on a reader who had already opened it.
  it("is the same button and menu afterwards, with the current link then marked", async () => {
    const parts = () => [...page.querySelectorAll(`header > button, ${HEADER}`)];
    const before = parts();
    expect(before).toHaveLength(2);
    expect(page.querySelectorAll("[aria-current]")).toHaveLength(0);
    await becomeKnown();
    expect(texts(page, `${HEADER} [aria-current="page"]`)).toEqual(["For host organisations"]);
    expect(parts()).toHaveLength(2);
    parts().forEach((part, index) => expect(part).toBe(before[index]));
  });

  it("closes when one of its links is followed", async () => {
    const toggle = vi.fn();
    stubToggle(page, toggle);
    expect(page.querySelectorAll("[aria-current]")).toHaveLength(0);
    await click(page.querySelectorAll(`${HEADER} a`)[2]);
    expect(toggle).toHaveBeenCalledExactlyOnceWith(false);
    await becomeKnown();
  });
});

describe("mobile menu on a screen that changes width", () => {
  // The wireframe's phone layout ends at 700px.
  const PHONE = 390;
  const toggle = vi.fn();

  beforeEach(async () => {
    await unmountAll();
    resizeTo(PHONE);
    toggle.mockClear();
    page = await render(frame());
    stubToggle(page, toggle);
  });

  it("closes the menu when the screen reaches the wide layout", () => {
    resizeTo(701);
    expect(toggle).toHaveBeenCalledExactlyOnceWith(false);
  });

  it("leaves the menu alone while the screen stays narrow", () => {
    resizeTo(700);
    expect(toggle).not.toHaveBeenCalled();
  });

  it("leaves the menu alone when a wide screen becomes narrow", () => {
    resizeTo(900);
    toggle.mockClear();
    resizeTo(PHONE);
    expect(toggle).not.toHaveBeenCalled();
  });

  it("stops watching when removed", async () => {
    await unmountAll();
    resizeTo(900);
    expect(toggle).not.toHaveBeenCalled();
  });
});

describe("brand", () => {
  it("links home from header and footer, named once for screen readers", () => {
    const brands = [...page.querySelectorAll('a[aria-label="TravelKind home"]')];
    expect(brands.map((brand) => brand.getAttribute("href"))).toEqual(["/", "/"]);
    for (const brand of brands) {
      expect(brand.querySelector("img")?.getAttribute("alt")).toBe("");
      expect(brand.querySelector('[aria-hidden="true"]')?.textContent).toBe("TRAVELKIND");
    }
  });

  it("sets TRAVEL in bold and KIND in the book weight", () => {
    const word = page.querySelector("header a [aria-hidden]");
    expect(word?.querySelector("b")?.className).toContain("font-bold");
    expect(word?.querySelector("span")?.className).toContain("font-light");
    expect(word?.className).toContain("font-wordmark");
  });

  it("loads the header logo at once and the footer logo when needed", () => {
    expect(page.querySelector("header img")?.getAttribute("loading")).toBe("eager");
    expect(page.querySelector("footer img")?.getAttribute("loading")).toBe("lazy");
  });

  const tokens = readTokens(readSource(TOKENS_FILE));
  const LOGO_SIZES = ["--logo-width", "--logo-width-narrow"].concat(
    ["", "-narrow", "-footer", "-footer-narrow"].map((suffix) => `--text-wordmark${suffix}`),
  );

  it.each(LOGO_SIZES)("keeps %s when the reader enlarges text, so it fits a phone", (name) => {
    expect(tokens.get(name)).toMatch(/^\d+px$/);
  });

  it("tells the browser the width each logo is drawn at", () => {
    const wide = tokens.get("--logo-width");
    const narrow = tokens.get("--logo-width-narrow");
    const sizes = (area: string) => page.querySelector(`${area} img`)?.getAttribute("sizes");
    expect(sizes("header")).toBe(`${WIDE_QUERY} ${wide}, ${narrow}`);
    expect(sizes("footer")).toBe(narrow);
    expect(page.querySelector("header img")?.className).toContain("w-(--logo-width-narrow)");
    expect(page.querySelector("header img")?.className).toContain("wide:w-(--logo-width)");
    expect(page.querySelector("footer img")?.className).toContain("w-(--logo-width-narrow)");
  });

  it("serves the official logo file", () => {
    expect(
      decodeURIComponent(page.querySelector("header img")?.getAttribute("src") ?? ""),
    ).toContain(LOGO.src);
  });
});
