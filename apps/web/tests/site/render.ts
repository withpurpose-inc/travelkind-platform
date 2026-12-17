// Renders a component into a DOM, for tests that run in happy-dom.
import type { DetachedWindowAPI } from "happy-dom";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, vi } from "vitest";

// The handle happy-dom adds to its window for controlling the pretend browser.
declare global {
  interface Window {
    happyDOM?: DetachedWindowAPI;
  }
}

const mounted: Root[] = [];
vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);

export const render = async (node: ReactNode): Promise<HTMLElement> =>
  (await renderAgain(node)).page;

// The same, with the way to draw it again in place, as a page shown afresh is.
export async function renderAgain(node: ReactNode) {
  const page = document.body.appendChild(document.createElement("div"));
  const root = createRoot(page);
  mounted.push(root);
  const redraw = (next: ReactNode) => act(async () => root.render(next));
  await redraw(node);
  return { page, redraw };
}

export const click = (element: Element) =>
  act(async () => void element.dispatchEvent(new MouseEvent("click", { bubbles: true })));

// As a browser does when someone types or chooses: React hears of it.
export async function put(element: Element, value: string): Promise<void> {
  const own = Object.getPrototypeOf(element) as object;
  const setter = Object.getOwnPropertyDescriptor(own, "value")!.set!;
  await act(async () => {
    setter.call(element, value);
    const kind = element instanceof HTMLSelectElement ? "change" : "input";
    element.dispatchEvent(new Event(kind, { bubbles: true }));
  });
}

const browser = () => {
  if (!window.happyDOM) throw new Error("this helper needs the happy-dom environment");
  return window.happyDOM;
};

// The panel of a page under this heading, if there is one.
export const panelOf = (page: ParentNode, title: string) =>
  [...page.querySelectorAll("section")].find(
    (section) => section.querySelector(":scope > h2, :scope > h3")?.textContent === title,
  );

// The colour family of each status badge, in the page's order.
export const tones = (page: ParentNode) =>
  [...page.querySelectorAll("span.rounded-pill:not([aria-hidden])")].map(
    (badge) => /bg-status-(\w+)/.exec(badge.className)?.[1],
  );

// Puts the pretend browser at an address, without loading anything.
export const visit = (url: string): void => browser().setURL(url);

// Changes the screen width. Media queries are re-evaluated, as in a browser.
export const resizeTo = (width: number): void => browser().setViewport({ width });

export async function unmountAll(): Promise<void> {
  await act(async () => mounted.splice(0).forEach((root) => root.unmount()));
  document.body.replaceChildren();
}

afterEach(unmountAll);

export const texts = (scope: ParentNode, selector: string): string[] =>
  [...scope.querySelectorAll(selector)].map((element) => element.textContent ?? "");

export const hrefs = (scope: ParentNode, selector: string): (string | null)[] =>
  [...scope.querySelectorAll(selector)].map((element) => element.getAttribute("href"));

// The level of the heading that opens each section directly under a page.
export const sectionHeadings = (page: ParentNode): (string | undefined)[] =>
  [...page.querySelectorAll(":scope > section")].map(
    (section) => section.querySelector("h1, h2")?.tagName,
  );

// The button whose words include these.
export const buttonWith = (scope: ParentNode, words: string): HTMLButtonElement | undefined =>
  [...scope.querySelectorAll("button")].find((each) => each.textContent?.includes(words));
