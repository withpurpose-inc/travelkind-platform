// How much of its limit a box holds, kept up as it is typed in. It reads the box
// it names, so any box can have one, with no change to the box.
"use client";

import { useEffect, useState } from "react";

type Props = Readonly<{
  // The id of the box counted.
  of: string;
  // What it was drawn with, which is what is shown until the first key.
  initial: number;
  // Says the count: the words are the app's own.
  say: (count: number) => string;
}>;

export function CharacterCount({ of, initial, say }: Props) {
  const [count, setCount] = useState(initial);
  useEffect(() => {
    const box = document.getElementById(of);
    if (!(box instanceof HTMLInputElement || box instanceof HTMLTextAreaElement)) return;
    const read = () => setCount(box.value.length);
    box.addEventListener("input", read);
    return () => box.removeEventListener("input", read);
  }, [of]);
  // Not announced at each key: the limit itself is what the box enforces.
  return <span className="text-note tabular-nums">{say(count)}</span>;
}
