// What every page shown for a failure does with it.
"use client";

import { useEffect } from "react";
import { reportBrowserError } from "./browser";

// Reports each failure once.
export function useReportedError(error: Error): void {
  useEffect(() => {
    void reportBrowserError(error);
  }, [error]);
}
