// Shown in place of a page that failed, between the header and footer, which
// still work.
"use client";

import { useReportedError } from "@/features/error-reporting/use-reported-error";
import { siteCopy } from "./copy";
import { Notice } from "./notice";

export function PageFailure({ error }: Readonly<{ error: Error }>) {
  useReportedError(error);
  return <Notice {...siteCopy.placeholders.failed} />;
}
