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

export async function render(node: ReactNode): Promise<HTMLElement> {
  const container = document.body.appendChild(document.createElement("div"));
  const root = createRoot(container);
  mounted.push(root);
  await act(async () => root.render(node));
  return container;
}

export const click = (element: Element) =>
  act(async () => void element.dispatchEvent(new MouseEvent("click", { bubbles: true })));

// Changes the screen width. Media queries are re-evaluated, as in a browser.
export function resizeTo(width: number): void {
  if (!window.happyDOM) throw new Error("resizeTo needs the happy-dom environment");
  window.happyDOM.setViewport({ width });
}

export async function unmountAll(): Promise<void> {
  await act(async () => mounted.splice(0).forEach((root) => root.unmount()));
  document.body.replaceChildren();
}

afterEach(unmountAll);

export const texts = (scope: ParentNode, selector: string): string[] =>
  [...scope.querySelectorAll(selector)].map((element) => element.textContent ?? "");

export const hrefs = (scope: ParentNode, selector: string): (string | null)[] =>
  [...scope.querySelectorAll(selector)].map((element) => element.getAttribute("href"));
