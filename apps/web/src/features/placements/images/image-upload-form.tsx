// The form that takes an image in: a file, what it shows, and that it may be used.
"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { ACTION_STYLE } from "@/ui/action-style";
import { useFormFault } from "@/ui/form/fault";
import { FileDrop } from "@/ui/form/file-drop";
import { PendingButton } from "@/ui/form/pending-button";
import { TextField } from "@/ui/form/text-field";
import { TickBox } from "@/ui/form/tick-box";
import { placementsCopy } from "../copy";
import { IMAGE_FIELD, type SlotActions } from "../image-state";
import { ImageMessage } from "./image-message";
import { useImageUpload } from "./use-image-upload";

const { images } = placementsCopy;
const ACCEPT = "image/jpeg,image/png,image/webp";

type Props = Readonly<{ actions: SlotActions; replacing: boolean }>;

export function ImageUploadForm({ actions, replacing }: Props) {
  const [served, send] = useActionState(actions.upload, {});
  const direct = useImageUpload({ actions, sendToServer: send });
  // The script's answer is the latest, until the form is sent again.
  const state = direct.answer ?? served;
  const fault = useFormFault<"file" | "altText" | "permission">(
    state.problem?.startsWith("altText")
      ? "altText"
      : state.problem === "permission"
        ? "permission"
        : state.problem
          ? "file"
          : undefined,
  );
  const form = useRef<HTMLFormElement>(null);
  // Only at first: after that it is the reader's to open and shut.
  const [startsOpen] = useState(Boolean(state.problem));
  const percent = direct.progress;
  const sending = percent !== undefined;
  // Once it is kept, what was typed and chosen is not wanted again.
  useEffect(() => {
    if (state.saved) form.current?.reset();
  }, [state]);
  const label = replacing ? images.replace : images.upload;
  const fields = (
    <>
      <FileDrop
        name={IMAGE_FIELD.file}
        label={images.fileLabel}
        prompt={images.choose}
        chosen={images.selected}
        accept={ACCEPT}
        fault={fault.of("file")}
      />
      <TextField
        name={IMAGE_FIELD.altText}
        label={images.altText}
        hint={images.altHint}
        defaultValue={state.altText ?? ""}
        key={state.altText}
        fault={fault.of("altText")}
        autoComplete="off"
      />
      <TickBox
        name={IMAGE_FIELD.permission}
        label={images.permission}
        fault={fault.of("permission")}
      />
      {percent !== undefined && (
        <p role="status" className="mb-3 text-note">
          <progress value={percent} max={100} className="mr-2 align-middle">
            {percent}
          </progress>
          {images.progress(percent)}
        </p>
      )}
      <PendingButton className={ACTION_STYLE} pendingLabel={images.uploading} disabled={sending}>
        {label}
      </PendingButton>
    </>
  );
  return (
    <form
      ref={form}
      action={send}
      onSubmit={direct.onSubmit}
      onChange={direct.forget}
      noValidate
      className="mt-4"
    >
      <ImageMessage state={state} faultId={fault.id} />
      {replacing ? (
        // Shut until wanted, and open again when it has something to say: a
        // form sent with no script comes back with its answer in it.
        <details open={startsOpen}>
          <summary className="tap-target cursor-pointer text-small font-semibold text-link underline">
            {images.replace}
          </summary>
          <div className="mt-3">{fields}</div>
        </details>
      ) : (
        fields
      )}
    </form>
  );
}
