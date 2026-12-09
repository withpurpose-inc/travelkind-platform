// How a script sends an image: straight to the storage with a link the server
// gives, saying how far it has got, and then telling the server it is there. Where
// it cannot, the file goes to the server in the form, as it does without a script.
"use client";

import { startTransition, useState, type FormEvent } from "react";
import {
  IMAGE_FIELD,
  type ImageFormState,
  type ImageStart,
  type SlotActions,
} from "../image-state";

type Link = Extract<ImageStart, { ok: true }>;

// Sends the file as the link says; whether the storage took it. The progress is
// a whole number of percent.
function putFile(
  { url, method, headers }: Link,
  file: File,
  onProgress: (percent: number) => void,
): Promise<boolean> {
  return new Promise((resolve) => {
    const request = new XMLHttpRequest();
    request.open(method, url);
    for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
    request.upload.onprogress = ({ lengthComputable, loaded, total }) => {
      if (lengthComputable) onProgress(Math.round((loaded / total) * 100));
    };
    request.onload = () => resolve(request.status >= 200 && request.status < 300);
    request.onerror = () => resolve(false);
    request.send(file);
  });
}

// What the server needs to finish an image: not the file, which it has.
function saidIn(form: FormData): FormData {
  const said = new FormData();
  for (const name of [IMAGE_FIELD.altText, IMAGE_FIELD.permission]) {
    const value = form.get(name);
    if (typeof value === "string") said.set(name, value);
  }
  return said;
}

type Options = Readonly<{
  actions: Pick<SlotActions, "start" | "finish">;
  // Sends the form to the server as a form without a script would be.
  sendToServer: (form: FormData) => void;
}>;

export function useImageUpload({ actions, sendToServer }: Options) {
  const [answer, setAnswer] = useState<ImageFormState>();
  const [progress, setProgress] = useState<number>();

  async function run(form: FormData, file: File) {
    const asked = { contentType: file.type, size: file.size };
    try {
      const started = await actions.start(asked, saidIn(form));
      if (!started.ok) {
        setAnswer({ problem: started.problem, altText: String(form.get(IMAGE_FIELD.altText)) });
        return;
      }
      setProgress(0);
      if (!(await putFile(started, file, setProgress))) {
        // Perhaps the storage cannot be reached from here: the server can.
        setProgress(undefined);
        startTransition(() => sendToServer(form));
        return;
      }
      setAnswer(await actions.finish(started.id, saidIn(form)));
    } catch {
      setAnswer({ problem: "upload_failed" });
    } finally {
      setProgress(undefined);
    }
  }

  return {
    // What came of it, if the script sent it.
    answer,
    // Percent, while the file is on its way to the storage.
    progress,
    onSubmit(event: FormEvent<HTMLFormElement>) {
      const form = new FormData(event.currentTarget);
      const file = form.get(IMAGE_FIELD.file);
      // No file: the server says so, as it does without a script.
      if (!(file instanceof File) || file.size === 0) return;
      event.preventDefault();
      setAnswer(undefined);
      startTransition(() => run(form, file));
    },
    forget: () => setAnswer(undefined),
  };
}
