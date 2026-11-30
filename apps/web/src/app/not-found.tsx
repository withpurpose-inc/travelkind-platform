// An address with no page. Next.js answers it with 404.
import type { Metadata } from "next";
import { siteCopy } from "@/features/site/copy";
import { Notice } from "@/features/site/notice";
import { SiteFrame } from "@/features/site/site-frame";

const { notFound } = siteCopy.placeholders;

export const metadata: Metadata = { title: notFound.title };

export default function NotFound() {
  return (
    <SiteFrame>
      <Notice {...notFound} />
    </SiteFrame>
  );
}
