// Whether a form holds something that has not been saved, and a warning before a
// reload or a closed tab would drop it. A link followed within the app keeps it.
"use client";

import { useEffect, useState, type FormEvent } from "react";

// Whether a box holds other than what it was drawn with.
function changed(box: Element): boolean {
  if (box instanceof HTMLTextAreaElement) return box.value !== box.defaultValue;
  if (box instanceof HTMLSelectElement) {
    // With no choice drawn as the answer, the first is the one shown.
    const drawn = [...box.options].findIndex((option) => option.defaultSelected);
    return box.selectedIndex !== Math.max(drawn, 0);
  }
  if (!(box instanceof HTMLInputElement)) return false;
  if (box.type === "checkbox" || box.type === "radio") return box.checked !== box.defaultChecked;
  return box.value !== box.defaultValue;
}

// `answer` is what the last send came back with, and `kept` whether what was
// sent is saved: refused or out of date, it is shown again and is not.
export function useUnsaved(answer: object, kept: boolean) {
  const [typed, setTyped] = useState({ since: answer, differs: false });
  const unsaved = !kept || (typed.since === answer && typed.differs);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);
  return {
    unsaved,
    onChange(event: FormEvent<HTMLFormElement>) {
      const differs = [...event.currentTarget.elements].some(changed);
      setTyped({ since: answer, differs });
    },
  };
}
