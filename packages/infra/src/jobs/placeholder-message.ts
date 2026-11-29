// Stand-in words until TravelKind supplies them (docs/05, G03). Editable copy
// and templates arrive with the first real message.
import type { RenderMessage } from "@travelkind/core";

export const placeholderMessage: RenderMessage = async ({ templateKey }) => {
  const words = `[Placeholder: TravelKind to supply the words of "${templateKey}"]`;
  return { subject: words, text: words, html: `<p>${escapeHtml(words)}</p>` };
};

const ENTITIES: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
};

const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (character) => ENTITIES[character]);
