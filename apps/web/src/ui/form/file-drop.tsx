// A box to choose a file in, or to drop one on. The box is a real file input, so
// that it works from the keyboard and without a script; a script adds the drop and
// says which file was chosen.
"use client";

import { useEffect, useId, useRef, useState, type ComponentProps } from "react";
import { faulty } from "./fault";
import { hintId } from "./labelled";

type Props = Omit<ComponentProps<"input">, "type" | "onChange" | "children"> &
  Readonly<{
    name: string;
    label: string;
    // What the box says before a file is chosen, and before what was chosen.
    prompt: string;
    chosen: string;
    // Names the message that says what is wrong with this field.
    fault?: string;
    hint?: string;
  }>;

export function FileDrop({ id: given, name, label, prompt, chosen, fault, hint, ...input }: Props) {
  const made = useId();
  const id = given ?? made;
  const field = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string>();
  const [over, setOver] = useState(false);

  // A form that is reset, as after it is sent, has chosen nothing.
  useEffect(() => {
    const form = field.current?.form;
    const clear = () => setFile(undefined);
    form?.addEventListener("reset", clear);
    return () => form?.removeEventListener("reset", clear);
  }, []);

  const choose = (files: FileList | null) => setFile(files?.[0]?.name);

  return (
    <div className="mb-4">
      <label
        htmlFor={id}
        onDragOver={(event) => {
          event.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setOver(false);
          if (field.current && event.dataTransfer.files.length > 0) {
            field.current.files = event.dataTransfer.files;
            choose(field.current.files);
          }
        }}
        className={`flex min-h-24 cursor-pointer flex-col items-center justify-center gap-1 rounded-panel border-2 border-dashed p-4 text-center text-small transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 ${
          over ? "border-action bg-sunken" : "border-field bg-raised hover:bg-sunken"
        } ${fault ? "border-line-danger" : ""}`}
      >
        {/* Read out, for the box says only what to do with it. */}
        <span className="sr-only">{label}</span>
        <span className="text-note font-semibold">{file ? `${chosen} ${file}` : prompt}</span>
        <input
          {...input}
          {...faulty(fault, hint && hintId(id))}
          ref={field}
          id={id}
          name={name}
          type="file"
          onChange={(event) => choose(event.currentTarget.files)}
          className="sr-only"
        />
      </label>
      {hint && (
        <p id={hintId(id)} className="mt-2 text-note">
          {hint}
        </p>
      )}
    </div>
  );
}
