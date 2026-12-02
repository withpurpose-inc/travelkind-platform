// What the Admin lists share: the heading, a way between pages, and words for a
// list with nothing in it.
import type { Page } from "@travelkind/core";
import type { ReactNode } from "react";
import { directoryCopy } from "@/features/directory/copy";
import { routes } from "@/features/site/routes";
import { PageLink } from "@/ui/page-link";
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
      <PageLink href={routes.admin} className="tap-target mb-4 text-note text-link">
        {directoryCopy.backToAdmin}
      </PageLink>
      <Eyebrow>{AREAS.admin.eyebrow}</Eyebrow>
      <SectionHeading level={1}>{title}</SectionHeading>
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
    </section>
  );
}
