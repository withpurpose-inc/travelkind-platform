// What a form sent.
import "server-only";

// A field as text. A form can also hold files or nothing at all, and an action
// can be called with something that is no form.
export function textOf(form: FormData, name: string): string {
  const value = form instanceof FormData ? form.get(name) : null;
  return typeof value === "string" ? value : "";
}

// The one choice picked from a group of choices to pick one of: the last value
// the group sent, since a group sends an empty one first, so that picking nothing
// is an answer too.
export function choiceOf(form: FormData, name: string): string {
  const values = form instanceof FormData ? form.getAll(name) : [];
  const last = values.at(-1);
  return typeof last === "string" ? last : "";
}
