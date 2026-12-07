// @vitest-environment happy-dom
// A code to scan, a button that copies, and a numbered part of a page.
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyButton } from "@/ui/copy-button";
import { NumberedSection } from "@/ui/numbered-section";
import { QrCode } from "@/ui/qr-code";
import { click, render, texts } from "../site/render";

afterEach(() => vi.restoreAllMocks());

describe("a code to scan", () => {
  it("keeps four clear squares on every side of it, on its own ground", async () => {
    const page = await render(<QrCode picture={{ size: 21, path: "M0 0Z" }} label="Scan me" />);
    const svg = page.querySelector("svg")!;
    expect(svg.getAttribute("viewBox")).toBe("-4 -4 29 29");
    expect(svg.getAttribute("role")).toBe("img");
    expect(svg.getAttribute("aria-label")).toBe("Scan me");
    const ground = svg.querySelector("rect")!;
    expect(["x", "y", "width", "height"].map((name) => ground.getAttribute(name))).toEqual([
      "-4",
      "-4",
      "29",
      "29",
    ]);
  });
});

describe("a button that copies", () => {
  const button = <CopyButton text="KEY" label="Copy" copied="Copied" failed="Not copied" />;
  const told = (page: ParentNode) => texts(page, '[role="status"]');

  it("is not there before scripts run, when it could do nothing", () => {
    expect(renderToString(button)).toBe("");
  });

  it("copies the text, and says so", async () => {
    const write = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    const page = await render(button);
    expect(told(page)).toEqual([""]);
    await click(page.querySelector("button")!);
    expect(write).toHaveBeenCalledExactlyOnceWith("KEY");
    expect(told(page)).toEqual(["Copied"]);
  });

  it("says when it could not", async () => {
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("refused"));
    const page = await render(button);
    await click(page.querySelector("button")!);
    expect(told(page)).toEqual(["Not copied"]);
  });
});

describe("a numbered part of a page", () => {
  it("is a region named by its heading, with a number not read out", async () => {
    const page = await render(
      <NumberedSection number={2} title="Keep these">
        <p>them</p>
      </NumberedSection>,
    );
    const section = page.querySelector("section")!;
    const heading = section.querySelector("h2")!;
    expect(section.getAttribute("aria-labelledby")).toBe(heading.id);
    expect(texts(heading, '[aria-hidden="true"]')).toEqual(["2"]);
    expect(texts(heading, "span:last-child")).toEqual(["Keep these"]);
    expect(section.querySelector("p")?.textContent).toBe("them");
  });
});
