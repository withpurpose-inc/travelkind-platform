// A placement address that names none published. This page is made for each
// request, so it is told from inside the public layout, which already has the
// header and footer: the page-wide one would draw them twice.
import { siteCopy } from "@/features/site/copy";
import { PagePanel } from "@/features/site/page-panel";

export default function PlacementNotFound() {
  return <PagePanel {...siteCopy.placeholders.notFound} />;
}
