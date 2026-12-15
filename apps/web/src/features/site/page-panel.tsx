// A page with only a heading, a line of text and a way on: one not built yet, one
// that isn't there, or one that failed.
import { CentredPanel } from "@/ui/centred-panel";
import { PageLink } from "@/ui/page-link";
import { siteCopy } from "./copy";
import { routes } from "./routes";

export function PagePanel({ title, body }: Readonly<{ title: string; body: string }>) {
  return (
    <CentredPanel title={title}>
      <p className="mb-6">{body}</p>
      <PageLink href={routes.home} className="tap-target text-small text-link">
        {siteCopy.placeholders.backHome}
      </PageLink>
    </CentredPanel>
  );
}
