// What the Admin lists share: the heading, the records, a way between pages, and
// words for a list with nothing in it.
import type { Page } from "@travelkind/core";
import { AREAS } from "@/features/roles/areas";
import { Pager } from "@/ui/pager";
import { DataTable, type Column } from "@/ui/workspace/data-table";
import { EmptyState } from "@/ui/workspace/empty-state";
import { PageHeader } from "@/ui/workspace/page-header";

type Props<Item> = Readonly<{
  title: string;
  none: string;
  // Nothing when the person asking may not read it.
  found: Page<Item> | undefined;
  address: string;
  pager: Readonly<{ label: string; previous: string; next: string; at: (page: number) => string }>;
  columns: ReadonlyArray<Column<Item>>;
}>;

export function ListPage<Item extends Readonly<{ id: string }>>(props: Props<Item>) {
  const { title, none, found, address, pager, columns } = props;
  return (
    <>
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={title} />
      {!found || found.items.length === 0 ? (
        <EmptyState>{none}</EmptyState>
      ) : (
        <DataTable label={title} columns={columns} rows={found.items} />
      )}
      {found && (
        <Pager
          label={pager.label}
          page={found.page}
          hasMore={found.hasMore}
          hrefFor={(next) => `${address}?page=${next}`}
          words={pager}
        />
      )}
    </>
  );
}
