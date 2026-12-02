// What a form sent.
import "server-only";

// A field as text. A form can also hold files or nothing at all, and an action
// can be called with something that is no form.
export function textOf(form: FormData, name: string): string {
  const value = form instanceof FormData ? form.get(name) : null;
  return typeof value === "string" ? value : "";
}
