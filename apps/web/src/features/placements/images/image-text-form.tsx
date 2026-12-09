// The form that rewrites what an image is said to show.
"use client";

import { useActionState } from "react";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { useFormFault } from "@/ui/form/fault";
import { PendingButton } from "@/ui/form/pending-button";
import { TextField } from "@/ui/form/text-field";
import { placementsCopy } from "../copy";
import { IMAGE_FIELD, type ImageAction } from "../image-state";
import { ImageMessage } from "./image-message";

const { images } = placementsCopy;

type Props = Readonly<{ action: ImageAction; altText: string }>;

export function ImageTextForm({ action, altText }: Props) {
  const [state, send] = useActionState(action, {});
  const fault = useFormFault<"altText">(state.problem ? "altText" : undefined);
  return (
    <form action={send} noValidate>
      <ImageMessage state={state} faultId={fault.id} />
      <TextField
        name={IMAGE_FIELD.altText}
        label={images.altText}
        hint={images.altHint}
        defaultValue={state.altText ?? altText}
        key={state.altText ?? altText}
        fault={fault.of("altText")}
        autoComplete="off"
      />
      <PendingButton className={SECONDARY_STYLE} pendingLabel={images.saving}>
        {images.saveText}
      </PendingButton>
    </form>
  );
}
