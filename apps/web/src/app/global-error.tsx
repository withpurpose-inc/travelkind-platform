// Shown when the app fails around a page, in its header for instance. It takes the
// whole document's place, so it brings its own styles, fonts and logo, and not
// the header and footer, which may be what failed.
"use client";

import { useReportedError } from "@/features/error-reporting/use-reported-error";
import { siteCopy } from "@/features/site/copy";
import { PagePanel } from "@/features/site/page-panel";
import { routes } from "@/features/site/routes";
import { BrandLockup } from "@/ui/brand-lockup";
import { fontVariables } from "./fonts";
import "./globals.css";

export default function GlobalError({ error }: Readonly<{ error: Error }>) {
  useReportedError(error);
  const { failed } = siteCopy.placeholders;

  return (
    <html lang="en" className={`${fontVariables} antialiased`}>
      <body>
        <title>{failed.title}</title>
        <header className="page-column py-5 wide:py-6">
          <BrandLockup href={routes.home} label={siteCopy.homeLabel} variant="header" />
        </header>
        <main>
          <PagePanel {...failed} />
        </main>
      </body>
    </html>
  );
}
