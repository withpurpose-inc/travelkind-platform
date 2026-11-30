// Shown when the app itself fails to render. It has none of the brand's look yet.
"use client";

import NextError from "next/error";
import { useEffect } from "react";
import { reportBrowserError } from "@/features/error-reporting/browser";

export default function GlobalError({ error }: Readonly<{ error: Error }>) {
  useEffect(() => {
    void reportBrowserError(error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        {/* Next.js's own page. The App Router gives no status code, so none is named. */}
        <NextError statusCode={0} />
      </body>
    </html>
  );
}
