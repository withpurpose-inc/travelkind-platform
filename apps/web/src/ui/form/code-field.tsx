// A box for a code read from somewhere else: spaced out, so that it can be
// checked by eye. No length limit: a code is often pasted with spaces.
import type { ComponentProps } from "react";
import { TextField } from "./text-field";

type Props = Omit<ComponentProps<typeof TextField>, "className" | "required" | "autoComplete">;

export function CodeField(props: Props) {
  return (
    <TextField
      {...props}
      required
      autoComplete="one-time-code"
      className="text-center font-mono tracking-widest"
    />
  );
}
