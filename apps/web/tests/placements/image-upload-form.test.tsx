// @vitest-environment happy-dom
// The form that takes an image in, with a script and without one.
import { MEDIA_TYPES } from "@travelkind/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { placementsCopy } from "@/features/placements/copy";
import { IMAGE_ACCEPT, type ImageStart, type SlotActions } from "@/features/placements/image-state";
import { ImageUploadForm } from "@/features/placements/images/image-upload-form";
import { act } from "react";
import { click, put, render, texts } from "../site/render";

const { images } = placementsCopy;
const LINK: ImageStart = {
  ok: true,
  id: "i1",
  url: "https://storage.example.test/k",
  method: "PUT",
  headers: { "content-type": "image/png" },
};

// A browser's request, which answers as it is told to.
const request = vi.hoisted(() => ({
  outcome: "ok" as "ok" | "refused" | "broken",
  sent: [] as unknown[],
}));
class FakeRequest {
  upload: { onprogress?: (event: unknown) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  status = 200;
  headers: Record<string, string> = {};
  open = vi.fn();
  setRequestHeader(name: string, value: string) {
    this.headers[name] = value;
  }
  send(body: unknown) {
    request.sent.push([body, this.headers]);
    this.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
    if (request.outcome === "broken") this.onerror?.();
    else {
      this.status = request.outcome === "ok" ? 200 : 403;
      this.onload?.();
    }
  }
}

const actions = () => ({
  upload: vi.fn(async () => ({ saved: true })),
  describe: vi.fn(),
  remove: vi.fn(),
  start: vi.fn(async (): Promise<ImageStart> => LINK),
  finish: vi.fn(async () => ({ saved: true })),
});
const draw = (given: ReturnType<typeof actions>, replacing = false) =>
  render(<ImageUploadForm actions={given as unknown as SlotActions} replacing={replacing} />);

// What choosing a file in the box does.
async function choose(page: HTMLElement, file: File | undefined, alt = "A team", ticked = true) {
  const input = page.querySelector<HTMLInputElement>('input[type="file"]')!;
  if (file) {
    const list = new DataTransfer();
    list.items.add(file);
    await act(async () => {
      input.files = list.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  await put(page.querySelector('input[name="altText"]')!, alt);
  const tick = page.querySelector<HTMLInputElement>('input[name="permission"]')!;
  if (ticked) await click(tick);
}
const png = () => new File([Uint8Array.from([1, 2, 3, 4])], "team.png", { type: "image/png" });
const send = (page: HTMLElement) => click(page.querySelector('button[type="submit"]')!);

beforeEach(() => {
  request.outcome = "ok";
  request.sent = [];
  vi.stubGlobal("XMLHttpRequest", FakeRequest);
});
afterEach(() => vi.unstubAllGlobals());

describe("the file the form offers to choose", () => {
  it("is of the kinds the app takes, as core names them, and no others", async () => {
    const page = await draw(actions());
    expect(page.querySelector<HTMLInputElement>('input[type="file"]')?.accept).toBe(
      Object.keys(MEDIA_TYPES).join(","),
    );
    expect(IMAGE_ACCEPT.split(",")).toEqual(["image/jpeg", "image/png", "image/webp"]);
  });
});

describe("sending an image with a script", () => {
  it("asks for a link, sends the file there, says how far it got, and tells the server it is there", async () => {
    const given = actions();
    const page = await draw(given);
    await choose(page, png());
    await send(page);
    expect(given.start).toHaveBeenCalledWith(
      { contentType: "image/png", size: 4 },
      expect.any(FormData),
    );
    // What is said of the file, not the file.
    const said = (given.start.mock.calls[0] as unknown as [unknown, FormData])[1];
    expect([...said.keys()].sort()).toEqual(["altText", "permission"]);
    expect(request.sent).toHaveLength(1);
    expect(request.sent[0]).toEqual([expect.any(File), { "content-type": "image/png" }]);
    // Not the file again, which the server has: what was said of it.
    const finished = given.finish.mock.calls[0] as unknown as [string, FormData];
    expect(finished[0]).toBe("i1");
    expect([...finished[1].keys()].sort()).toEqual(["altText", "permission"]);
    expect(finished[1].get("altText")).toBe("A team");
    expect(given.upload).not.toHaveBeenCalled();
    expect(texts(page, "[role=status]")).toEqual([images.saved]);
    // What was typed and chosen is not wanted again.
    expect(page.querySelector<HTMLInputElement>('input[name="altText"]')?.value).toBe("");
    expect(page.querySelector<HTMLInputElement>('input[name="permission"]')?.checked).toBe(false);
  });

  it("says what is wrong with the file, and sends nothing, when the server refuses it", async () => {
    const given = actions();
    given.start.mockResolvedValue({ ok: false, problem: "too_large" });
    const page = await draw(given);
    await choose(page, png());
    await send(page);
    expect(texts(page, "[role=alert]")).toEqual([images.problems.too_large]);
    expect(request.sent).toEqual([]);
    expect(given.finish).not.toHaveBeenCalled();
    // What was typed is still there.
    expect(page.querySelector<HTMLInputElement>('input[name="altText"]')?.value).toBe("A team");
  });

  it.each(["refused", "broken"] as const)(
    "gives the file to the server in the form when the storage does not take it (%s)",
    async (outcome) => {
      request.outcome = outcome;
      const given = actions();
      const page = await draw(given);
      await choose(page, png());
      await send(page);
      expect(given.upload).toHaveBeenCalledOnce();
      expect(given.finish).not.toHaveBeenCalled();
      const form = (given.upload.mock.calls[0] as unknown as [unknown, FormData])[1];
      expect((form.get("image") as File).name).toBe("team.png");
    },
  );

  it("says the upload did not finish when the server cannot be asked", async () => {
    const given = actions();
    given.start.mockRejectedValue(new Error("down"));
    const page = await draw(given);
    await choose(page, png());
    await send(page);
    expect(texts(page, "[role=alert]")).toEqual([images.problems.upload_failed]);
  });

  it("tells what the server said once it has looked at the file", async () => {
    const given = actions();
    given.finish.mockResolvedValue({ problem: "unreadable", altText: "A team" } as never);
    const page = await draw(given);
    await choose(page, png());
    await send(page);
    expect(texts(page, "[role=alert]")).toEqual([images.problems.unreadable]);
  });

  it("says Replace where there is an image already", async () => {
    const page = await draw(actions(), true);
    expect(page.querySelector('button[type="submit"]')?.textContent).toBe(images.replace);
    expect((await draw(actions())).querySelector('button[type="submit"]')?.textContent).toBe(
      images.upload,
    );
  });
});

describe("sending an image without a script", () => {
  it("leaves the choosing of a file to the server's form, which says if none was chosen", async () => {
    const given = actions();
    given.upload.mockResolvedValue({ problem: "no_file" } as never);
    const page = await draw(given);
    await choose(page, undefined);
    await send(page);
    expect(given.start).not.toHaveBeenCalled();
    expect(texts(page, "[role=alert]")).toEqual([images.problems.no_file]);
  });
});
