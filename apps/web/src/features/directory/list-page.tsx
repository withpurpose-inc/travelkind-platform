// What the Admin lists share: the heading, a way between pages, and words for a
// list with nothing in it.
import type { Page } from "@travelkind/core";
import type { ReactNode } from "react";
import { AREAS } from "@/features/roles/areas";
import { Eyebrow } from "@/ui/eyebrow";
import { Pager } from "@/ui/pager";
import { SectionHeading } from "@/ui/section-heading";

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
    <section className="page-column py-12 wrap-anywhere wide:py-16">
      <Eyebrow>{AREAS.admin.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{title}</SectionHeading>
      {!found || found.items.length === 0 ? (
        <p className="text-small">{none}</p>
      ) : (
        children(found.items)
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
    </section>
  );
}
