// @vitest-environment happy-dom
// The parts a workspace's pages are made of: tables, lists, what is told once
// something is done, parts that open, journeys, progress and the way between pages.
import { act, useState } from "react";
import { describe, expect, it } from "vitest";
import { DetailsList } from "@/ui/details-list";
import { DoneMessage } from "@/ui/form/done";
import { FaultMessage } from "@/ui/form/fault";
import { Pager } from "@/ui/pager";
import { DataTable } from "@/ui/workspace/data-table";
import { Disclosure } from "@/ui/disclosure";
import { Progress } from "@/ui/workspace/progress";
import { Steps } from "@/ui/steps";
import { click, render, texts, visit } from "../site/render";

describe("a table of records", () => {
  const table = () =>
    render(
      <DataTable
        label="Things"
        rows={[{ id: "a" }, { id: "b" }]}
        columns={[
          { heading: "Name", cell: ({ id }) => `name ${id}` },
          { heading: "Size", cell: ({ id }) => `size ${id}` },
          { heading: "Remove", unseen: true, cell: () => null },
        ]}
      />,
    );

  it("names each column and each row", async () => {
    const page = await table();
    expect(texts(page, "thead th[scope=col]")).toEqual(["Name", "Size", "Remove"]);
    expect(texts(page, "tbody th[scope=row]")).toEqual(["name a", "name b"]);
    expect(texts(page, "tbody td")).toEqual(["size a", "", "size b", ""]);
  });

  it("hides from sight only the heading that says so", async () => {
    expect(texts(await table(), "thead .sr-only")).toEqual(["Remove"]);
  });

  it("lets only a column of long words take several lines", async () => {
    const page = await render(
      <DataTable
        label="Things"
        rows={[{ id: "a" }]}
        columns={[
          { heading: "Name", long: true, cell: () => "a name" },
          { heading: "Day", cell: () => "a day" },
          { heading: "Note", long: true, cell: () => "a note" },
        ]}
      />,
    );
    expect(texts(page, "tbody .whitespace-normal")).toEqual(["a name", "a note"]);
  });

  it("is a region of its name that the keyboard can reach, to scroll it", async () => {
    const region = (await table()).querySelector("[role=region]")!;
    expect(region.getAttribute("aria-label")).toBe("Things");
    expect(region.getAttribute("tabindex")).toBe("0");
  });
});

describe("a list of what is known", () => {
  it("gives each name with what it is, two alike among them", async () => {
    const page = await render(
      <DetailsList
        details={[
          { term: "Town", value: "Here" },
          { term: "Town", value: "There" },
        ]}
      />,
    );
    expect(texts(page, "dt")).toEqual(["Town", "Town"]);
    expect(texts(page, "dd")).toEqual(["Here", "There"]);
  });
});

describe("what is told once something is done", () => {
  it("is read out as it appears", async () => {
    const page = await render(<DoneMessage>Saved</DoneMessage>);
    expect(texts(page, "[role=status]")).toEqual(["Saved"]);
  });

  it.each([undefined, ""])("is not there when there is nothing to tell: %j", async (nothing) => {
    const page = await render(<DoneMessage>{nothing}</DoneMessage>);
    expect(page.querySelector("[role=status]")).toBeNull();
  });
});

describe("what is told when something went wrong", () => {
  it("is read out as it appears, and is named when a field points to it", async () => {
    const page = await render(<FaultMessage id="why">Not saved</FaultMessage>);
    expect(texts(page, "[role=alert]")).toEqual(["Not saved"]);
    expect(page.querySelector("[role=alert]")?.id).toBe("why");
  });

  it("needs no name when it is about the form as a whole", async () => {
    const page = await render(<FaultMessage>Not saved</FaultMessage>);
    expect(page.querySelector("[role=alert]")?.hasAttribute("id")).toBe(false);
  });

  it.each([undefined, "", false])(
    "is not there when there is nothing to tell: %j",
    async (nothing) => {
      const page = await render(<FaultMessage>{nothing}</FaultMessage>);
      expect(page.querySelector("[role=alert]")).toBeNull();
    },
  );
});

describe("a part that opens", () => {
  it("is open when asked, and shows beside its summary what it is given", async () => {
    const page = await render(
      <Disclosure summary="Section one" aside={<b>Complete</b>} open>
        <p>within</p>
      </Disclosure>,
    );
    expect(page.querySelector("details")?.open).toBe(true);
    expect(texts(page, "summary b")).toEqual(["Complete"]);
  });

  it("is closed, named by its summary, with a mark read out to nobody", async () => {
    const page = await render(
      <Disclosure summary="Section one">
        <p id="within">within</p>
      </Disclosure>,
    );
    expect(page.querySelector("details")?.open).toBe(false);
    expect(texts(page, "summary span:not([aria-hidden])")).toEqual(["Section one"]);
    expect(page.querySelector("summary [aria-hidden=true]")).not.toBeNull();
    expect(page.querySelector("details #within")).not.toBeNull();
  });
});

describe("a part that the address names", () => {
  const draw = () =>
    render(
      <>
        <Disclosure id="section-one" summary="One">
          <p>within</p>
        </Disclosure>
        <Disclosure id="section-two" summary="Two">
          <p>within</p>
        </Disclosure>
      </>,
    );
  const opened = (page: ParentNode) =>
    [...page.querySelectorAll("details")].map((each) => each.open);

  it("is open, and the others are not", async () => {
    visit("http://localhost/host#section-two");
    expect(opened(await draw())).toEqual([false, true]);
  });

  it("is shut when the address names none of them", async () => {
    visit("http://localhost/host#elsewhere");
    expect(opened(await draw())).toEqual([false, false]);
  });

  it("opens when the address comes to name it, and stays open when it names another", async () => {
    visit("http://localhost/host");
    const page = await draw();
    await act(async () => {
      window.location.hash = "#section-one";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    expect(opened(page)).toEqual([true, false]);
  });
});

describe("a part that is drawn again", () => {
  // Draws the part asked open or not, and again with the other once pressed.
  function Redrawn({ first, then }: Readonly<{ first: boolean; then: boolean }>) {
    // Counted, so that it is drawn again even when asked the same as before.
    const [drawings, setDrawings] = useState(0);
    return (
      <>
        <button onClick={() => setDrawings(drawings + 1)}>again</button>
        <Disclosure summary={`Section ${drawings}`} open={drawings ? then : first}>
          within
        </Disclosure>
      </>
    );
  }
  const drawn = async (first: boolean, then: boolean) => {
    const page = await render(<Redrawn first={first} then={then} />);
    const part = page.querySelector("details")!;
    return { part, again: () => click(page.querySelector("button")!) };
  };

  it.each([
    ["stays open when no longer asked to be", true, false],
    ["opens when asked to later", false, true],
  ])("%s", async (_, first, then) => {
    const { part, again } = await drawn(first, then);
    expect(part.open).toBe(first);
    await again();
    expect(part.open).toBe(true);
  });

  it("stays as the reader closed it", async () => {
    const { part, again } = await drawn(true, true);
    part.open = false;
    await again();
    expect(part.querySelector("summary")?.textContent).toContain("Section 1");
    expect(part.open).toBe(false);
  });
});

describe("the way between a list's pages", () => {
  it("names each way by its words, with an arrow read out to nobody", async () => {
    const page = await render(
      <Pager
        label="Pages"
        page={2}
        hasMore
        hrefFor={(to) => `/list?page=${to}`}
        words={{ previous: "Back", next: "On", at: (at) => `At ${at}` }}
      />,
    );
    expect(texts(page, "a")).toEqual(["←Back", "On→"]);
    expect(texts(page, "a [aria-hidden=true]")).toEqual(["←", "→"]);
  });
});

describe("the stages of a journey", () => {
  it("are numbered, the ones behind marked and said to be, and the present one current", async () => {
    const page = await render(
      <Steps
        done="Done"
        steps={[
          { title: "One", state: "done" },
          { title: "Two", state: "current" },
          { title: "Three", state: "upcoming" },
        ]}
      />,
    );
    expect(texts(page, "li > [aria-hidden=true]")).toEqual(["✓", "2", "3"]);
    expect(texts(page, "li > span:last-child")).toEqual(["One Done", "Two", "Three"]);
    expect(texts(page, ".sr-only")).toEqual([" Done"]);
    expect(texts(page, "li[aria-current=step] > span:last-child")).toEqual(["Two"]);
  });
});

describe("how much of something is done", () => {
  it("is told in words that name the bar, which shows as much", async () => {
    const page = await render(<Progress label="1 of 4" done={1} total={4} />);
    const bar = page.querySelector("progress")!;
    expect([bar.value, bar.max]).toEqual([1, 4]);
    expect(page.querySelector(`label[for="${bar.id}"]`)?.textContent).toBe("1 of 4");
  });
});
