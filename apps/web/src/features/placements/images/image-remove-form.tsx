// The button that takes an image away.
"use client";

import { useActionState } from "react";
import { QUIET_STYLE } from "@/ui/action-style";
import { useFormFault } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { placementsCopy } from "../copy";
import type { ImageAction } from "../image-state";
import { ImageMessage } from "./image-message";

const { images } = placementsCopy;

export function ImageRemoveForm({ action }: Readonly<{ action: ImageAction }>) {
  const [state, send] = useActionState(action, {});
  const fault = useFormFault();
  return (
    <form action={send}>
      <ImageMessage state={state} faultId={fault.id} />
      <PendingButton className={QUIET_STYLE} pendingLabel={images.removing}>
        {images.remove}
      </PendingButton>
    </form>
  );
}
