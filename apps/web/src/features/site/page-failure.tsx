// Shown in place of a page that failed, between the header and footer, which
// still work.
"use client";

import { useReportedError } from "@/features/error-reporting/use-reported-error";
import { siteCopy } from "./copy";
import { PagePanel } from "./page-panel";

export function PageFailure({ error }: Readonly<{ error: Error }>) {
  useReportedError(error);
  return <PagePanel {...siteCopy.placeholders.failed} />;
}
