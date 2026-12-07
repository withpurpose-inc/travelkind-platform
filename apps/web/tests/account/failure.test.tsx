// @vitest-environment happy-dom
// What is shown in place of an account page that failed.
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountFailure from "@/app/(auth)/error";
import { accountCopy } from "@/features/account/copy";
import { render, texts } from "../site/render";
import { send } from "./page-helpers";

const stale = vi.hoisted(() => ({ is: false }));
const report = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ unstable_isUnrecognizedActionError: () => stale.is }));
vi.mock("@/features/error-reporting/browser", () => ({ reportBrowserError: report }));

beforeEach(() => {
  vi.resetAllMocks();
  stale.is = false;
});

describe("a failed account page", () => {
  const failure = (error: Error) => <AccountFailure error={error} />;

  it("asks to be loaded again when its form is out of date, and reports nothing", async () => {
    stale.is = true;
    const reload = vi.spyOn(window.location, "reload").mockImplementation(() => {});
    const page = await render(failure(new Error("Server Action was not found")));
    expect(texts(page, "h1")).toEqual([accountCopy.stale.title]);
    expect(reload).not.toHaveBeenCalled();
    await send(page);
    expect(reload).toHaveBeenCalledOnce();
    expect(report).not.toHaveBeenCalled();
  });

  it("is a failed page like any other otherwise", async () => {
    const error = new Error("something else");
    const page = await render(failure(error));
    expect(texts(page, "h1")).toEqual(["[Something went wrong]"]);
    expect(report).toHaveBeenCalledExactlyOnceWith(error);
  });
});
