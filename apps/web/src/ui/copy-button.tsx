// A button that copies some text, and says whether it did.
"use client";

import { useState, useSyncExternalStore } from "react";
import { SECONDARY_STYLE } from "./action-style";

type Props = Readonly<{
  text: string;
  label: string;
  // What is said once it has copied, and when it could not.
  copied: string;
  failed: string;
}>;

const unchanging = () => () => {};

export function CopyButton({ text, label, copied, failed }: Props) {
  // Without scripts it could do nothing, so it is not there until they run.
  const live = useSyncExternalStore(
    unchanging,
    () => true,
    () => false,
  );
  const [told, setTold] = useState<string>();
  if (!live) return null;
  const copy = async () => {
    setTold(undefined);
    try {
      await navigator.clipboard.writeText(text);
      setTold(copied);
    } catch {
      // Refused, or a browser that offers no clipboard here.
      setTold(failed);
    }
  };
  return (
    <span className="flex flex-wrap items-center gap-3">
      <button type="button" onClick={copy} className={SECONDARY_STYLE}>
        {label}
      </button>
      <span role="status" className="text-note">
        {told}
      </span>
    </span>
  );
}
