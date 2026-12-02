// What the tests of the account pages do with a page they have shown.
import { click, texts } from "../site/render";

export const field = (page: ParentNode, name: string) => {
  const found = page.querySelector<HTMLInputElement>(`input[name="${name}"]:not([type=radio])`);
  if (!found) throw new Error(`no field ${name}`);
  return found;
};
export const buttons = (page: ParentNode) => [...page.querySelectorAll("button")];
export const alerts = (page: ParentNode) => texts(page, '[role="alert"]');

// Sends the form the button is in, as filled in.
export async function send(page: ParentNode, button = 0, typed: Record<string, string> = {}) {
  for (const [name, value] of Object.entries(typed)) field(page, name).value = value;
  await click(buttons(page)[button]);
}
