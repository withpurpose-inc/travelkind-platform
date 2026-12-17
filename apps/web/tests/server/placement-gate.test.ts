// What is answered for a placement address before its page is made.
import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { turnAwayUnpublished } from "@/server/placement-gate";

const read = vi.hoisted(() => vi.fn());
const report = vi.hoisted(() => vi.fn());
vi.mock("@/server/public-placement", () => ({ readPublished: read }));
vi.mock("@/server/error-reporting", () => ({ report }));

const APP = "https://app.example.test";
const ask = (path: string, method = "GET") =>
  turnAwayUnpublished(new NextRequest(`${APP}${path}`, { method }));

beforeEach(() => vi.resetAllMocks());

describe("a request for a placement that is published", () => {
  it("is let through, after asking for the address as written", async () => {
    read.mockResolvedValue({ placement: {} });
    await expect(ask("/placements/clean-water")).resolves.toBeUndefined();
    expect(read).toHaveBeenCalledWith("clean-water");
  });

  it("is asked for by its decoded address", async () => {
    read.mockResolvedValue({ placement: {} });
    await ask("/placements/caf%C3%A9");
    expect(read).toHaveBeenCalledWith("café");
  });
});

describe("a request for a placement that is not published", () => {
  it.each(["GET", "HEAD"])("is answered as no page, kept by nobody: %s", async (method) => {
    read.mockResolvedValue(undefined);
    const answer = await ask("/placements/gone", method);
    expect(answer?.headers.get("x-middleware-rewrite")).toBe(`${APP}/_not-found`);
    expect(answer?.headers.get("cache-control")).toBe("private, no-store");
  });

  it("is so when the address cannot be read, without looking for it", async () => {
    const answer = await ask("/placements/%E0%A4%A");
    expect(answer?.headers.get("x-middleware-rewrite")).toBe(`${APP}/_not-found`);
    expect(read).not.toHaveBeenCalled();
  });
});

describe("a request that is for no one placement's page", () => {
  it.each([
    ["/", "GET"],
    ["/placements", "GET"],
    ["/placements/", "GET"],
    ["/placements/one/more", "GET"],
    ["/placements/one/apply/more", "GET"],
    ["/placements/one/review", "GET"],
    ["/host/placements/one", "GET"],
    ["/placementsx/one", "GET"],
    ["/placements/one", "POST"],
  ])("is let be, without asking: %s %s", async (path, method) => {
    await expect(ask(path, method)).resolves.toBeUndefined();
    expect(read).not.toHaveBeenCalled();
  });
});

describe("a request when the placement cannot be read", () => {
  it("is let through to the page, which shows that something failed, and is reported", async () => {
    const failure = new Error("database away");
    read.mockRejectedValue(failure);
    await expect(ask("/placements/one")).resolves.toBeUndefined();
    expect(report).toHaveBeenCalledWith(failure);
  });
});

describe("a request for the pages of applying to a placement", () => {
  it.each(["/placements/one/apply", "/placements/one/apply/review"])(
    "is turned away where the placement is not published, and let through where it is: %s",
    async (path) => {
      read.mockResolvedValue(undefined);
      expect((await ask(path))?.headers.get("x-middleware-rewrite")).toBe(`${APP}/_not-found`);
      read.mockResolvedValue({ placement: {} });
      await expect(ask(path)).resolves.toBeUndefined();
      expect(read).toHaveBeenLastCalledWith("one");
    },
  );
});
