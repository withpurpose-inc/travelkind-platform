// A page that is linked from the site but not built yet.
import type { Metadata } from "next";
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";
import { siteCopy } from "./copy";
import { routes } from "./routes";

type PlaceholderKey = Exclude<keyof typeof siteCopy.placeholders, "backHome">;

export function placeholderRoute(key: PlaceholderKey) {
  const { title, body } = siteCopy.placeholders[key];
  const metadata: Metadata = { title };
  function Page() {
    return (
      <section className="page-column py-12 wide:py-16">
        <SectionHeading level={1}>{title}</SectionHeading>
        <p className="mb-6 max-w-152.5">{body}</p>
        <PageLink href={routes.home} className="tap-target text-small text-link">
          {siteCopy.placeholders.backHome}
        </PageLink>
      </section>
    );
  }
  return { metadata, Page };
}
