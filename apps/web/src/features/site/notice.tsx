// A page with only a heading, a line of text and a way on: one not built yet, one
// that isn't there, or one that failed.
import { PageLink } from "@/ui/page-link";
import { SectionHeading } from "@/ui/section-heading";
import { siteCopy } from "./copy";
import { routes } from "./routes";

export function Notice({ title, body }: Readonly<{ title: string; body: string }>) {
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
