// @vitest-environment happy-dom
// The pages shown for an address with no page, and for a page that failed.
import { beforeEach, describe, expect, it, vi } from "vitest";
import AuthFailure from "@/app/(auth)/error";
import PublicFailure from "@/app/(public)/error";
import NotFound, { metadata } from "@/app/not-found";
import { hrefs, render, texts } from "./render";

const report = vi.hoisted(() => vi.fn());
vi.mock("@/features/error-reporting/browser", () => ({ reportBrowserError: report }));
vi.mock("next/navigation", () => ({
  usePathname: () => "/nothing-here",
  unstable_isUnrecognizedActionError: () => false,
}));

beforeEach(() => report.mockClear());

describe("the page for an address with no page", () => {
  it("is titled, marked as a placeholder, framed, and links home", async () => {
    const page = await render(<NotFound />);
    expect(metadata).toEqual({ title: "[Page not found]" });
    expect(texts(page, "h1")).toEqual(["[Page not found]"]);
    expect(texts(page, "main p")).toEqual([expect.stringMatching(/^\[.*\]$/)]);
    expect(hrefs(page, "main a")).toEqual(["/"]);
    expect(page.querySelectorAll("header, footer")).toHaveLength(2);
    expect(report).not.toHaveBeenCalled();
  });
});

describe.each([
  ["public", PublicFailure],
  ["sign-in", AuthFailure],
])("the page for a failed %s page", (_, Failure) => {
  it("is marked as a placeholder, links home and leaves the frame to the layout", async () => {
    const page = await render(<Failure error={new Error("render failed")} />);
    expect(texts(page, "h1")).toEqual(["[Something went wrong]"]);
    expect(texts(page, "p")).toEqual([expect.stringMatching(/^\[.*\]$/)]);
    expect(hrefs(page, "a")).toEqual(["/"]);
    expect(page.querySelectorAll("header, footer")).toHaveLength(0);
  });

  it("reports the failure, and says nothing of it to the reader", async () => {
    const error = new Error("a detail for the log alone");
    const page = await render(<Failure error={error} />);
    expect(report).toHaveBeenCalledExactlyOnceWith(error);
    expect(page.textContent).not.toContain("a detail for the log alone");
  });
});
