// An address with no page. Next.js answers it with 404.
import type { Metadata } from "next";
import { siteCopy } from "@/features/site/copy";
import { PagePanel } from "@/features/site/page-panel";
import { SiteFrame } from "@/features/site/site-frame";

const { notFound } = siteCopy.placeholders;

export const metadata: Metadata = { title: notFound.title };

export default function NotFound() {
  return (
    <SiteFrame>
      <PagePanel {...notFound} />
    </SiteFrame>
  );
}
