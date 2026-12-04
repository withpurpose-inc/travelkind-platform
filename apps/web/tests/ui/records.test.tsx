// @vitest-environment happy-dom
// The parts that show records: a table, a list of what is known, what is told
// once something is done, a part that opens, and the way between a list's pages.
import { describe, expect, it } from "vitest";
import { DetailsList } from "@/ui/details-list";
import { DoneMessage } from "@/ui/form/done";
import { Pager } from "@/ui/pager";
import { DataTable } from "@/ui/workspace/data-table";
import { Disclosure } from "@/ui/workspace/disclosure";
import { render, texts } from "../site/render";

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

describe("a part that opens", () => {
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
