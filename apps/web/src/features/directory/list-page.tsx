// What the Admin lists share: the heading, a way between pages, and words for a
// list with nothing in it.
import type { Page } from "@travelkind/core";
import type { ReactNode } from "react";
import { AREAS } from "@/features/roles/areas";
import { Pager } from "@/ui/pager";
import { PageHeader } from "@/ui/workspace/page-header";

type Props<Item> = Readonly<{
  title: string;
  none: string;
  // Nothing when the person asking may not read it.
  found: Page<Item> | undefined;
  address: string;
  pager: Readonly<{ label: string; previous: string; next: string; at: (page: number) => string }>;
  children: (items: ReadonlyArray<Item>) => ReactNode;
}>;

export function ListPage<Item>({ title, none, found, address, pager, children }: Props<Item>) {
  return (
    <>
      <PageHeader eyebrow={AREAS.admin.eyebrow} title={title} />
      {!found || found.items.length === 0 ? (
        <p className="text-small">{none}</p>
      ) : (
        // A table keeps its words whole and scrolls sideways on a narrow screen.
        <div role="region" aria-label={title} tabIndex={0} className="overflow-x-auto wrap-normal">
          {children(found.items)}
        </div>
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
